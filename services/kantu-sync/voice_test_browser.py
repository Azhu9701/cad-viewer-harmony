"""Run python3 -B voice_test_browser.py with Playwright Chromium installed."""

from playwright.sync_api import expect, sync_playwright

import voice
from test_voice import local_service


PROBE = """(() => {
    // Observe native media capture and native RTCPeerConnection. No synthetic events or responses.
    const probe = window.voiceProbe = {capture:0, local:[], peers:[]};
    const media = navigator.mediaDevices;
    const capture = media.getUserMedia.bind(media);
    media.getUserMedia = async options => {
      probe.capture++;
      const stream = await capture(options);
      probe.local.push(...stream.getTracks());
      return stream;
    };
    const add = RTCPeerConnection.prototype.addTrack;
    RTCPeerConnection.prototype.addTrack = function(...args) {
      if (!probe.peers.includes(this)) probe.peers.push(this);
      return add.apply(this, args);
    };
    probe.received = async () => {
      const pc = probe.peers.at(-1);
      if (!pc || pc.connectionState !== "connected") return null;
      const result = await pc.getStats();
      for (const row of result.values()) {
        if (row.type === "inbound-rtp" && row.kind === "audio" && row.bytesReceived > 0 &&
            row.packetsReceived > 0 && row.totalAudioEnergy > 0) {
          return {packets:row.packetsReceived, bytes:row.bytesReceived, signal:row.totalAudioEnergy > 0};
        }
      }
      return null;
    };
})()"""


def open_page(browser, site, name, width, theme, errors, *, deny=False):
    ctx = browser.new_context(viewport={"width":width, "height":840}, has_touch=True, color_scheme=theme,
                              permissions=[] if deny else None)
    ctx.add_init_script(PROBE)
    page = ctx.new_page()
    page.set_default_timeout(9000)
    page.on("pageerror", lambda error: errors.append(type(error).__name__))
    def network(route):
        if route.request.url.startswith(site.base + "/"):
            route.continue_()
        else:
            errors.append("external request")
            route.abort()
    ctx.route("**/*", network)
    page.goto(site.base)
    page.locator('#login [name="username"]').fill(name)
    page.locator('#login [name="password"]').fill(site.password)
    page.get_by_role("button", name="登录", exact=True).click()
    expect(page.locator("#voice-review")).to_be_visible()
    expect(page.locator("#voice-review")).to_have_attribute("data-state", "idle")
    expect(page.locator("main")).not_to_have_attribute("inert", "")
    assert page.evaluate("voiceProbe.capture === 0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    return page


def click(page, key):
    page.locator(f'[data-voice="{key}"]').tap()


def state(page, value):
    expect(page.locator("#voice-review")).to_have_attribute("data-state", value, timeout=14000)


def released(page):
    assert page.evaluate("""() => voiceProbe.local.every(t=>t.readyState==="ended") &&
        voiceProbe.peers.every(pc=>pc.connectionState==="closed") &&
        !document.querySelector("#voice-review audio")?.srcObject""")


def exercise(browser, site):
    errors = []
    a = open_page(browser, site, "caller", 1180, "light", errors)
    b = open_page(browser, site, "reviewer", 335, "dark", errors)
    try:
        assert a.context is not b.context
        before = site.snapshot()
        site.op("outsider", "poll", 404)
        site.op("outsider", "invite", 404, peer="caller")
        a.get_by_label("语音对象用户名").fill("reviewer")
        click(a, "invite")
        state(a, "waiting")
        state(b, "incoming")
        assert a.evaluate("voiceProbe.capture===1 && !voiceProbe.peers.length")
        assert b.evaluate("voiceProbe.capture===0 && !voiceProbe.peers.length")
        assert all(c.pending is None and c.phase == "ringing" for c in voice._hub.calls.values())
        click(b, "hangup")
        state(a, "idle")
        released(a)
        assert b.evaluate("voiceProbe.capture===0")
        print("通过 · 同份图纸邀请、接听前不交换地址、拒接不采集、非成员拒绝")

        click(a, "invite")
        state(b, "incoming")
        click(b, "answer")
        for page in (a,b):
            state(page, "live")
            assert page.evaluate("""() => {
                const pc = voiceProbe.peers.at(-1);
                const audio = document.querySelector("#voice-review audio");
                return pc.getConfiguration().iceServers.length===0 &&
                    pc.getSenders().length===1 && pc.getSenders()[0].track.kind==="audio" &&
                    audio.srcObject?.getAudioTracks()[0]?.readyState==="live" && !audio.paused;
            }""")
            audio = page.wait_for_function("() => voiceProbe.received()", timeout=12000).json_value()
            print("通过 · 收到真实 WebRTC 音频包", audio)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert len(voice._hub.calls) == 1
        assert all(c.pending is None and c.phase == "live" for c in voice._hub.calls.values())
        assert site.snapshot() == before, "语音接通期间出现数据库变更"
        click(a, "mute")
        assert a.evaluate("!voiceProbe.local.at(-1).enabled")
        click(a, "mute")
        assert a.evaluate("voiceProbe.local.at(-1).enabled")
        click(a, "hangup")
        for page in (a,b):
            state(page, "idle")
            released(page)
        assert not voice._hub.calls
        assert site.snapshot() == before, "挂断后出现数据库变更"
        print("通过 · 双向音频、静音、挂断释放、数据库所有表前后一致")

        b.get_by_label("语音对象用户名").fill("caller")
        click(b, "invite")
        state(a, "incoming")
        click(a, "answer")
        state(a, "live")
        state(b, "live")
        b.locator('[data-view="team"]').tap()
        expect(b.locator("#voice-review")).to_be_hidden()
        state(a, "idle")
        released(a)
        released(b)
        assert not voice._hub.calls
        assert not errors, errors
        print("通过 · 反向通话、离开图纸页挂断、无脚本错误、无外部网页请求")
    finally:
        a.context.close()
        b.context.close()


def deny_capture(playwright, site):
    # No test auto-grant in this browser. The operating system microphone is never requested.
    browser = playwright.chromium.launch(headless=True, args=[
        "--use-fake-device-for-media-stream", "--disable-background-networking",
    ])
    try:
        errors = []
        page = open_page(browser, site, "caller", 375, "light", errors, deny=True)
        assert page.evaluate("async () => (await navigator.permissions.query({name:'microphone'})).state") == "denied"
        before = site.snapshot()
        page.get_by_label("语音对象用户名").fill("reviewer")
        click(page, "invite")
        expect(page.locator(".kv-state")).to_contain_text("麦克风")
        state(page, "idle")
        assert page.evaluate("voiceProbe.capture === 1 && !voiceProbe.local.length && !voiceProbe.peers.length")
        assert not voice._hub.calls and before == site.snapshot() and not errors
        print("通过 · 麦克风拒绝授权后没有音轨、通话或数据库写入")
    finally:
        browser.close()


if __name__ == "__main__":
    with local_service() as site, sync_playwright() as playwright:
        deny_capture(playwright, site)
        browser = playwright.chromium.launch(headless=True, args=[
            "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
            "--disable-background-networking",
        ])
        try:
            exercise(browser, site)
        finally:
            browser.close()
