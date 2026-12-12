import { photoAccessHelper } from '@kit.MediaLibraryKit';
import { common } from '@kit.AbilityKit';
import { fileIo, fileUri } from '@kit.CoreFileKit';
import { pasteboard } from '@kit.BasicServicesKit';

const PROFILE: string = 'https://github.com/Azhu9701';
const LINKS: Map<string, string> = new Map<string, string>([
  ['profile', PROFILE],
  ['github', 'https://github.com/Azhu9701/cad-viewer-harmony'],
  ['gitee', 'https://gitee.com/chentai_admin/cad-viewer-harmony'],
  ['gitcode', 'https://gitcode.com/gcw_javqMRzf/cad-viewer-harmony'],
]);
const REWARD: string = 'viewer/linked/about/wechat.png';

// Only the bundled image may be exported. No file name, URI or image data comes from the WebView.
async function saveReward(context: common.UIAbilityContext): Promise<string> {
  let tempPath: string = '';
  let helper: photoAccessHelper.PhotoAccessHelper | undefined = undefined;
  try {
    const bytes = await context.resourceManager.getRawFileContent(REWARD);
    if (!bytes.byteLength) return '未找到赞赏码';
    const png = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const asset = context.cacheDir + '/kantu-reward-' + Date.now() + '.png';
    helper = photoAccessHelper.getPhotoAccessHelper(context);
    const temp = fileIo.openSync(asset, fileIo.OpenMode.CREATE | fileIo.OpenMode.WRITE_ONLY | fileIo.OpenMode.TRUNC);
    tempPath = asset;
    try {
      if (fileIo.writeSync(temp.fd, png) !== png.byteLength) return '图片写入不完整，请重试';
    } finally { fileIo.closeSync(temp); }
    const options: photoAccessHelper.PhotoCreationConfig = {
      title: '看图-微信赞赏', fileNameExtension: 'png', photoType: photoAccessHelper.PhotoType.IMAGE
    };
    const uris = await helper.showAssetsCreationDialog([fileUri.getUriFromPath(asset)], [options]);
    if (!uris.length) return '已取消保存';
    const target = fileIo.openSync(uris[0], fileIo.OpenMode.WRITE_ONLY);
    try {
      if (fileIo.writeSync(target.fd, png) !== png.byteLength) return '图片写入不完整，请重试';
    } finally { fileIo.closeSync(target); }
    return '已保存到相册';
  } catch (_) {
    return '保存失败，请重试';
  } finally {
    if (tempPath) {
      try { fileIo.unlinkSync(tempPath); } catch (_) {}
    }
    if (helper) {
      try { await helper.release(); } catch (_) {}
    }
  }
}

export async function handleAboutAction(context: common.UIAbilityContext, action: string): Promise<string> {
  try {
    const link = LINKS.get(action);
    if (link !== undefined) {
      await context.startAbility({ action: 'ohos.want.action.viewData', uri: link, entities: ['entity.system.browsable'] });
      return '';
    }
    switch (action) {
      case 'copy':
        await pasteboard.getSystemPasteboard().setData(pasteboard.createData(pasteboard.MIMETYPE_TEXT_PLAIN, PROFILE));
        return '已复制主页地址';
      case 'save':
        return saveReward(context);
      default:
        return '该入口暂不可用';
    }
  } catch (_) {
    return action === 'copy' ? '请长按主页地址复制' : '无法打开链接';
  }
}
