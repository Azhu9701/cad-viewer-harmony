(() => {
  const registered = new Map();
  let current;

  function register(manifest, implementation, source) {
    if (manifest.apiVersion !== 1 || manifest.source !== source || registered.has(manifest.id)) {
      throw new Error('预览插件声明无效');
    }
    const descriptor = Object.freeze({ ...manifest,
      extensions: Object.freeze([...manifest.extensions]),
      locations: Object.freeze([...manifest.locations]),
    });
    registered.set(manifest.id, { descriptor, implementation });
  }

  function find(file) {
    return [...registered.values()].find(({ descriptor }) => descriptor.extensions.includes(file.kind));
  }

  function close() {
    const session = current;
    current = undefined;
    if (!session) return;
    session.controller.abort();
    session.observer?.disconnect();
    session.instance?.destroy();
  }

  async function open(file, read, target, location) {
    const plugin = find(file);
    if (!plugin) return false;
    close();
    const controller = new AbortController();
    const session = { controller };
    current = session;
    try {
      const bytes = await read(controller.signal);
      if (controller.signal.aborted) return true;
      const instance = await plugin.implementation.render({
        file: Object.freeze({ name: file.path.split('/').at(-1), kind: file.kind, size: file.size }),
        bytes, target, signal: controller.signal,
      });
      if (controller.signal.aborted) { instance.destroy(); return true; }
      session.instance = instance;
      if (instance.resize) {
        session.observer = new ResizeObserver(([size]) => instance.resize(size.contentRect));
        session.observer.observe(target);
      }
      if (location) instance.goTo?.(location);
      return true;
    } catch (error) {
      if (controller.signal.aborted) return true;
      close();
      throw error;
    }
  }

  window.PreviewPlugins = Object.freeze({
    registerBuiltin: (manifest, implementation) => register(manifest, implementation, 'builtin'),
    registerExternal: (manifest, implementation) => register(manifest, implementation, 'local'),
    open, close,
    supports: (file) => Boolean(find(file)),
    describe: () => [...registered.values()].map(({ descriptor }) => descriptor),
    goTo: (location) => current?.instance?.goTo?.(location) ?? false,
  });
})();
