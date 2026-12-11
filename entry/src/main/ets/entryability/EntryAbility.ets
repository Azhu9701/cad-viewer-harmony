import { UIAbility } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (error) => {
      if (error.code) {
        console.error('loadContent failed: ' + JSON.stringify(error));
      }
    });
    // Dark chrome: the app is a dark 3D viewport, so the system bars follow it
    // instead of leaving white bands above and below.
    windowStage.getMainWindow((err, win) => {
      if (err.code) {
        return;
      }
      win.setWindowSystemBarProperties({
        statusBarColor: '#14171C',
        statusBarContentColor: '#E9EDF2',
        navigationBarColor: '#14171C',
        navigationBarContentColor: '#E9EDF2'
      }).catch(() => {
      });
      // Keep the layout inside the safe area so the app bar stays visible.
      win.setWindowLayoutFullScreen(false).catch(() => {
      });
    });
  }
}
