(() => {
  const types = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp",
    gif: "image/gif", bmp: "image/bmp", svg: "image/svg+xml" };
  const kinds = new Set([...Object.keys(types), "tif", "tiff", "heic", "heif"]);
  let request = 0;
  let nativeRequest;

  async function render(entry, read, target) {
    const name = entry.path.split("/").at(-1);
    target.textContent = "正在读取图片…";
    if (entry.kind === "heic" || entry.kind === "heif") {
      const id = ++request;
      nativeRequest = { id, target, name };
      Harmony.decodeHeif(entry.id ?? 0, id);
      return;
    }
    const bytes = await read();
    if (!target.isConnected) return;
    if (entry.kind === "tif" || entry.kind === "tiff") {
      target.replaceChildren();
      await TiffPreview.render(bytes, target);
      return;
    }
    await showImage(name, new Blob([bytes], {type: types[entry.kind]}), target);
  }

  async function showImage(name, blob, target) {
    const url = URL.createObjectURL(blob);
    const image = document.createElement("img");
    image.alt = name;
    try {
      image.src = url;
      await image.decode();
      if (!target.isConnected) return;
      const info = document.createElement("p");
      info.textContent = `${image.naturalWidth} × ${image.naturalHeight} 像素`;
      target.replaceChildren(info, image);
    } finally { URL.revokeObjectURL(url); }
  }

  window.ImagePreview = Object.freeze({
    supports: (kind) => kinds.has(kind), render,
    open(name, kind) {
      const target = LinkedDocs.openContent(name);
      const read = async () => {
        const response = await fetch("https://cadviewer.local/picked-image", { cache: "no-store" });
        if (!response.ok) throw new Error("无法读取图片原件");
        return response.arrayBuffer();
      };
      render({ path: name, kind }, read, target).catch(() => { target.textContent = "无法解码这张图片"; });
    },
    async decoded(id, data) {
      const item = nativeRequest;
      if (item?.id !== id || !item.target.isConnected) return;
      nativeRequest = undefined;
      try {
        if (!data) throw new Error("图片解码失败");
        const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
        await showImage(item.name, new Blob([bytes], {type: "image/png"}), item.target);
      } catch { item.target.textContent = "无法解码这张 HEIC/HEIF 图片"; }
    },
  });
})();
