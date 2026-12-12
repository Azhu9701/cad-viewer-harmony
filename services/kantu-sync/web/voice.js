/* Audio only, using same-origin project signaling. No media capture on page load or on ring. */
(function (global) {
  "use strict";
  let current = null;

  function element(tag, text, cls) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }

  function supported() {
    const {protocol, hostname} = location;
    const loopback = protocol === "http:" && (hostname === "localhost" || hostname === "[::1]" || /^127\./.test(hostname));
    return global.isSecureContext && (protocol === "https:" || loopback) &&
      navigator.mediaDevices?.getUserMedia && global.RTCPeerConnection;
  }

  function stop(stream) {
    for (const track of stream?.getTracks() || []) track.stop();
  }

  function waitForIce(pc) {
    if (pc.iceGatheringState === "complete") return Promise.resolve();
    return new Promise(resolve => {
      const done = () => {
        clearTimeout(timer); pc.removeEventListener("icegatheringstatechange", check); resolve();
      };
      const check = () => { if (pc.iceGatheringState === "complete" || pc.signalingState === "closed") done(); };
      const timer = setTimeout(done, 4500);
      pc.addEventListener("icegatheringstatechange", check); check();
    });
  }

  // Gather once per side. Keep host candidates separate from the description.
  async function localSignal(pc, type) {
    const desc = type === "offer" ? await pc.createOffer() : await pc.createAnswer();
    await pc.setLocalDescription(desc);
    await waitForIce(pc);
    if (pc.signalingState === "closed") return null;
    const lines = pc.localDescription.sdp.split(/\r?\n/), candidates = [];
    const sdp = lines.filter(line => {
      if (line.startsWith("a=candidate:")) {
        if (/ typ host(?: |$)/.test(line)) candidates.push(line.slice(2));
        return false;
      }
      return line !== "a=end-of-candidates";
    }).join("\r\n");
    if (!candidates.length) throw Error("没有可用的直连地址，请检查浏览器和局域网设置");
    return {sdp, candidates};
  }

  async function remoteSignal(pc, type, data) {
    await pc.setRemoteDescription({type, sdp: data.sdp});
    for (const candidate of data.candidates) {
      await pc.addIceCandidate({candidate, sdpMLineIndex: 0});
    }
    await pc.addIceCandidate(null);
  }

  function mount({root, api, projectId, fileId, version, username}) {
    if (!root || !projectId || !fileId || !username) { unmount(); return; }
    const key = JSON.stringify([projectId, fileId, version, username]);
    if (current?.key === key && current.root === root) return;
    unmount();
    root.hidden = false; root.classList.add("kv-voice");
    const heading = element("h3", "语音审图");
    const status = element("p", "与正在查看这张图纸的成员直接通话。", "kv-state");
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    root.replaceChildren(heading, status);
    if (!supported()) {
      status.textContent = "语音需要支持 WebRTC 的浏览器和 HTTPS 或本机回环地址。";
      current = {key, root, dispose() { root.hidden = true; root.replaceChildren(); }}; return;
    }
    const tools = element("div", null, "kv-tools"), peer = element("input");
    peer.placeholder = "成员用户名"; peer.setAttribute("aria-label", "语音对象用户名");
    peer.maxLength = 80; peer.autocomplete = "off"; peer.autocapitalize = "none"; peer.spellcheck = false;
    const control = (name, label, action) => {
      const button = element("button", label); button.type = "button"; button.dataset.voice = name;
      button.addEventListener("click", action); return button;
    };
    const invite = control("invite", "发起语音", () => begin(true));
    const answer = control("answer", "接听", () => begin(false));
    const leave = control("hangup", "挂断", () => end("通话已结束"));
    const mute = control("mute", "静音", () => {
      if (!call?.stream) return;
      call.muted = !call.muted;
      for (const track of call.stream.getAudioTracks()) track.enabled = !call.muted;
      mute.textContent = call.muted ? "取消静音" : "静音";
      mute.setAttribute("aria-pressed", String(call.muted));
    });
    const play = control("play", "播放对方声音", () => listen(call));
    const audio = element("audio"); audio.autoplay = true; audio.setAttribute("playsinline", "");
    tools.append(peer, invite, answer, mute, play, leave);
    root.append(tools, audio, element("p", "发起或接听时申请麦克风权限。直连会向对方提供网络地址，双方需打开同一张图纸。", "kv-note"));
    const path = "/v1/files/" + encodeURIComponent(fileId) + "/voice";
    const send = payload => api(path, "POST", payload);
    let call = null, closed = false, timer, generation = 0;
    const active = c => !closed && c === call;
    function display(state, message) {
      root.dataset.state = state; status.textContent = message;
      const idle = state === "idle";
      peer.hidden = invite.hidden = !idle; answer.hidden = state !== "incoming";
      leave.hidden = idle; leave.textContent = state === "incoming" ? "拒接" : "挂断";
      mute.hidden = !call?.stream;
      if (idle) { play.hidden = true; mute.textContent = "静音"; mute.setAttribute("aria-pressed", "false"); }
    }
    function schedule(delay) {
      clearTimeout(timer);
      if (!closed) timer = setTimeout(poll, delay);
    }
    function end(message, signal = true) {
      const previous = call; call = null; generation++;
      clearTimeout(timer); clearTimeout(previous?.deadline); clearTimeout(previous?.disconnect);
      clearTimeout(previous?.watchdog);
      if (previous?.pc) {
        previous.pc.onconnectionstatechange = previous.pc.ontrack = null; previous.pc.close();
      }
      stop(previous?.stream); stop(audio.srcObject); audio.pause(); audio.srcObject = null;
      if (signal && previous?.id) send({op: "hangup", call: previous.id}).catch(() => {});
      if (!closed) { display("idle", message); schedule(1800); }
    }
    function fail(c, error) {
      if (!active(c)) return;
      const messages = {NotAllowedError: "未获麦克风权限，请检查站点授权", NotFoundError: "没有可用的麦克风",
        NotReadableError: "麦克风不可用，可能被其他应用占用", TypeError: "语音服务不可用，请检查网络",
        NotSupportedError: "浏览器未能启动音频采集，请检查麦克风和站点授权",
        SecurityError: "站点策略禁止使用麦克风，请检查浏览器授权",
        AbortError: "麦克风采集已中断，请重新发起",
        OperationError: "无法建立直连，请检查双方网络设置"};
      end(messages[error.name] || error.message || "语音连接中断");
    }
    async function listen(c) {
      if (!c || !active(c)) return;
      try { await audio.play(); if (active(c)) play.hidden = true; }
      catch { if (active(c)) play.hidden = false; }
    }
    function connected(c) {
      if (!active(c) || c.pc.connectionState !== "connected" || !audio.srcObject?.getAudioTracks().length) return;
      clearTimeout(c.deadline); clearTimeout(c.disconnect);
      display("live", "语音已连接 · " + c.peer);
    }
    function connect(c) {
      const pc = new RTCPeerConnection({iceServers: [], bundlePolicy: "max-bundle", iceCandidatePoolSize: 0});
      c.pc = pc;
      for (const track of c.stream.getAudioTracks()) pc.addTrack(track, c.stream);
      pc.ontrack = event => {
        if (!active(c) || event.track.kind !== "audio") return;
        audio.srcObject = new MediaStream([event.track]); listen(c); connected(c);
      };
      pc.onconnectionstatechange = () => {
        if (!active(c)) return;
        if (pc.connectionState === "connected") connected(c);
        else if (pc.connectionState === "disconnected") {
          display("connecting", "网络连接中断，正在等待恢复");
          clearTimeout(c.disconnect);
          c.disconnect = setTimeout(() => { if (active(c)) end("语音连接已中断"); }, 8000);
        } else if (["failed", "closed"].includes(pc.connectionState)) end("双方无法直连，请检查局域网或防火墙");
      };
      return pc;
    }
    function timeout(c, seconds, message) {
      clearTimeout(c.deadline);
      c.deadline = setTimeout(() => { if (active(c)) end(message); }, seconds * 1000);
    }
    async function begin(outgoing) {
      if (outgoing && call || !outgoing && !call?.incoming) return;
      const name = peer.value.trim().toLowerCase();
      if (outgoing && (!name || name === username.toLowerCase())) {
        status.textContent = "请填写另一位工作区成员的用户名"; peer.focus(); return;
      }
      generation++; clearTimeout(timer);
      const c = outgoing ? {peer: name, role: "caller"} : call;
      c.incoming = false; call = c; display("authorizing", "等待麦克风授权");
      timeout(c, 40, "麦克风授权超时，已取消通话");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio: true, video: false});
        if (!active(c)) { stop(stream); return; }
        c.stream = stream;
        for (const t of stream.getAudioTracks()) t.onended = () => { if (active(c)) end("麦克风已断开"); };
        const data = await send(outgoing ? {op: "invite", peer: name} : {op: "accept", call: c.id});
        if (!active(c)) {
          if (data.call) send({op: "hangup", call: data.call}).catch(() => {});
          return;
        }
        if (!data.call) { end("对方已挂断或邀请已过期", false); return; }
        c.id = data.call; c.peer = data.peer;
        if (outgoing) { display("waiting", "等待 " + c.peer + " 接听"); timeout(c, 46, "对方未接听"); }
        else connecting(c);
        schedule(100);
      } catch (err) { fail(c, err); }
    }
    function connecting(c) {
      display("connecting", "正在与 " + c.peer + " 建立直连");
      timeout(c, 35, "直连超时，请检查双方网络或防火墙");
    }
    async function advance(c, data) {
      if (data.phase === "ended") { end("对方已挂断、拒接或通话已过期", false); return; }
      if (c.role === "caller" && data.phase === "accepted" && !c.pc) {
        connecting(c);
        const packet = await localSignal(connect(c), "offer");
        if (active(c) && packet) await send({op: "offer", call: c.id, ...packet});
      } else if (c.role === "callee" && data.phase === "offered" && !c.pc) {
        const pc = connect(c);
        await remoteSignal(pc, "offer", data);
        if (!active(c)) return;
        const packet = await localSignal(pc, "answer");
        if (active(c) && packet) await send({op: "answer", call: c.id, ...packet});
      } else if (c.role === "caller" && data.phase === "answered" && c.pc && !c.pc.remoteDescription) {
        await remoteSignal(c.pc, "answer", data);
        if (active(c)) await send({op: "ack", call: c.id});
      }
    }
    async function poll() {
      const c = call, stamp = generation;
      if (closed || (c && !c.id)) return;
      if (c) c.watchdog = setTimeout(() => { if (active(c) && generation === stamp) end("语音服务响应超时"); }, 12000);
      try {
        const data = await send(c ? {op: "poll", call: c.id} : {op: "poll"});
        if (stamp !== generation || !active(c)) return;
        if (!c && data.phase === "ringing") {
          call = {id: data.call, peer: data.peer, role: "callee", incoming: true};
          display("incoming", data.peer + " 邀请你语音审图");
        } else if (c) await advance(c, data);
        if (stamp === generation) schedule(!call ? 1600 : root.dataset.state === "live" ? 1800 : 550);
      } catch (err) {
        if (closed || stamp !== generation) return;
        if (c) fail(c, err);
        else { status.textContent = "语音服务暂不可用，请检查登录和网络"; schedule(8000); }
      } finally { clearTimeout(c?.watchdog); }
    }
    function dispose() {
      closed = true; end(""); root.hidden = true; root.replaceChildren();
    }
    current = {key, root, dispose}; display("idle", status.textContent); schedule(0);
  }

  function unmount() {
    const old = current; current = null; old?.dispose();
  }
  global.addEventListener("pagehide", unmount);
  global.KantuVoice = {mount, unmount};
})(window);
