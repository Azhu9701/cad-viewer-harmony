"use strict";
const form = document.querySelector("form");
const output = document.getElementById("result");
form.onsubmit = async event => {
  event.preventDefault();
  if (form.inert) return;
  form.inert = true;
  output.textContent = "正在领取…";
  try {
    const download = event.submitter?.value === "file";
    const password = document.getElementById("password").value;
    const res = await fetch(location.pathname + "/open", {method:"POST", credentials:"omit",
      redirect:"error", headers:{"Content-Type":"application/json"}, body:JSON.stringify({password, download})});
    if (!res.ok) {
      output.textContent = res.status === 410 ? "分享已过期、次数用尽或已撤销" : "口令错误或没有权限";
      return;
    }
    if (download) {
      const url = URL.createObjectURL(await res.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      const encoded = res.headers.get("Content-Disposition").split("UTF-8''")[1];
      anchor.download = decodeURIComponent(encoded || "drawing.bin");
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      output.textContent = "已请求浏览器保存附件";
      return;
    }
    const data = await res.json();
    output.textContent = `${data.name || "图纸"} · V${data.version} · ${data.allowDownload ? "可下载" : data.preview ? "仅查看画面" : "仅查看说明"}`;
    if (data.maxUses) output.textContent += ` · 剩余 ${data.maxUses - data.uses} 次`;
    if (data.preview?.type === "image/png") {
      const bytes = Uint8Array.from(atob(data.preview.data), c => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], {type:"image/png"}));
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-label", "受控预览画面");
      canvas.width = image.width; canvas.height = image.height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      image.close(); output.append(canvas);
    }
    for (const c of data.comments || []) {
      const p = document.createElement("p");
      p.textContent = [c.text, ...c.replies].join(" / ");
      output.append(p);
    }
  } catch {
    output.textContent = "网络异常，无法确认领取结果";
  } finally { form.inert = false; }
};
