import { Configuration, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { fileUri } from '@kit.CoreFileKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  private mainWindow?: window.Window;

  private acceptDocument(want: Want): void {
    if (want.action !== 'ohos.want.action.viewData' || !want.uri) return;
    const uri = want.uri;
    if (!/^file:\/\/[a-zA-Z0-9_.-]+\//.test(uri) || uri.length > 8192 || uri.startsWith('file://local.cadviewer.harmony/')) return;
    try {
      const name = new fileUri.FileUri(uri).name;
      if (!name || /[\\/\x00-\x1f]/.test(name) || name === '.' || name === '..' || name.length > 220) return;
      if (!/[.](?:dxf|dwg|bin|kkf|stp|step|sldprt|3mf|ply|off|obj|stl|igs|iges|brep|amf|gltf|glb|stpz|dwfx|pdf)$/i.test(name)) return;
      AppStorage.setOrCreate<string>('kantuIncomingDocument', uri);
    } catch (_) { /* Invalid grants and malformed file names must not replace a pending document. */ }
  }

  onNewWant(want: Want): void {
    this.acceptDocument(want);
  }

  onCreate(want: Want): void { this.acceptDocument(want); }

  onWindowStageCreate(stage: window.WindowStage): void {
    stage.loadContent('pages/Index', (error) => {
      if (error.code) {
        console.error('loadContent failed: ' + JSON.stringify(error));
        return;
      }
      stage.getMainWindow((windowError, mainWindow) => {
        if (windowError.code) return;
        this.mainWindow = mainWindow;
        mainWindow.setWindowLayoutFullScreen(false).then(() => {
          this.applySystemTheme(this.context.config);
        }).catch((layoutError: Error) => console.error('window layout: ' + layoutError.message));
      });
    });
  }

  onConfigurationUpdate(config: Configuration): void {
    this.applySystemTheme(config);
  }

  onWindowStageDestroy(): void {
    this.mainWindow = undefined;
  }

  private applySystemTheme(config: Configuration): void {
    const mainWindow = this.mainWindow;
    if (!mainWindow) return;
    const dark = config.colorMode === ConfigurationConstant.ColorMode.COLOR_MODE_DARK;
    const background = dark ? '#101622' : '#F5F8FF';
    const foreground = dark ? '#F2F6FF' : '#14203A';
    try {
      mainWindow.setWindowBackgroundColor(background);
      mainWindow.setWindowSystemBarProperties({
        statusBarColor: background, statusBarContentColor: foreground,
        navigationBarColor: background, navigationBarContentColor: foreground,
        enableStatusBarAnimation: false, enableNavigationBarAnimation: false
      }).catch((error: Error) => console.error('system bar theme: ' + error.message));
    } catch (error) {
      console.error('window theme: ' + JSON.stringify(error));
    }
  }
}
