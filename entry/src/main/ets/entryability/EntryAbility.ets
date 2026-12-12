import { Configuration, ConfigurationConstant, UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  private mainWindow?: window.Window;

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
    const background = dark ? '#101415' : '#F8FAF9';
    const foreground = dark ? '#EEF3F1' : '#172422';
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
