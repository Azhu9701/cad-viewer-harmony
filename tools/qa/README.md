# 公开版复现与回归

在项目根目录执行。不要使用 `python -O`，测试依赖断言。使用新的输出目录，生成物无需提交。

## 桌面测试

需要 Python 3.10 或更高版本、NumPy、带 WebP 支持的 Pillow、PyMuPDF、Playwright 及其 Chromium、Node.js、CMake、C/C++ 编译器和 POSIX shell。浏览器测试在本地渲染，使用模拟原生桥。

```sh
OUT=$(mktemp -d)
python3 -m pip install numpy pillow pymupdf playwright requests
python3 -m playwright install chromium
sh tools/qa/dwg-smoke.sh
python3 -B tools/demo/verify.py
python3 -B tools/demo/package.py --check
node --test tools/qa/feature-measure.test.mjs
python3 tools/qa/kt01.py "$OUT/kt01"
python3 tools/qa/urdf_pose.py tools/demo/model "$OUT/urdf"
python3 tools/qa/reading.py "$OUT/reading"
python3 tools/qa/about.py --output "$OUT/about"
python3 tools/qa/feature-view.py --screens "$OUT/features"
python3 tools/qa/pdf-review.py --output "$OUT/pdf"
python3 tools/qa/sw-drawing.py "$OUT/sw"
python3 tools/qa/robot-library.py "$OUT/library"
```

- [工程联查、绑定与版本差异](bench-project.md)使用现有教学资产及独立生成的表格。
- [整机联查](kt01.py)使用随应用提供的 CVM4、清单及 PDF，检查三种窗口、选中零件、图纸切换、图层与审图入口。桌面 PDF 回调用 PyMuPDF 实现。
- [关于页](about.py)覆盖署名、按需加载、拆装、主页、三个仓库的原生操作和浏览器目标、相册回调。缺少图片时使用应用图标做离线界面测试，并模拟文件不存在的状态。真机仍需核实主页外跳、相册授权、图片落盘和扫码。
- [审图](pdf-review.py)默认生成独立扫描件。可追加 `--scan` 指定相同测试布局的 PDF。确认无识别能力时应保留未知，出现两条引线时应显示候选。
- [工程图缓存](sw-drawing.py)默认使用内存片段。实际文件分别通过 `--drawing`、`--notes-only`、`--multi`、`--legacy` 提供。模拟片段不能证明真实工程图兼容性。
- [DWG](dwg-smoke.sh)在临时目录中从库源码构建，生成 R2000 图纸，检查直线、圆和损坏输入，并核对已有文件没有被改写。结果仅覆盖该样件及所列失败场景。

## 重新生成样件

签出源码后可以直接构建应用。需要更新教学素材时，先阅读[整机生成说明](../demo/README.md)和[检具说明](../demo/drawings.md)。按检具说明配置 `OCC_PYTHON`，并使用一致的编译器、字体和图像编码器。

```sh
python3 -B tools/demo/robot.py
python3 -B tools/demo/verify.py
python3 -B tools/demo/drawings.py
python3 -B tools/demo/drawings.py --check
python3 -B tools/generate-linked-sample.py
python3 -B tools/demo/package.py
python3 -B tools/demo/package.py --check
```

[打包脚本](../demo/package.py)从实际顶点计算网格范围，生成投影图、整机清单和教学板，按文件内容组织索引并同步关于页的标注。若报告无引用的旧对象，先核实变更范围和保留要求，再从待发布的资产集中移除失效对象。原始用户文件不得用作测试输入提交。

## 设备验证

签名后在授权测试设备安装，核对手机与展开状态、手势、横竖屏切换、主题与字号。核对应用是否只请求保存选定的一张图，取消或拒绝后仍可继续操作。测试前备份重要工程，避免覆盖不同签名的应用。
