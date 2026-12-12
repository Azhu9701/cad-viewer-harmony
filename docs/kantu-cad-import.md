# 本地 IGES 和 BREP 三维导入

## 支持范围

通过文件选择器打开 `.iges`、`.igs` 或 `.brep`。这些格式与 STEP 共用查看器现有的 Open CASCADE WebAssembly 实例。转换和三角化都在本机执行，不上传文件，也无需额外安装 CAD 内核。

- IGES 支持能转换成三角网格的曲面和实体。内核按文件的单位声明换算为毫米。文件没有正确标注单位时，应按已知尺寸复核。
- BREP 支持 Open CASCADE 文本拓扑格式。文件通常不携带可靠的物理单位，查看器按毫米显示，不做自动缩放。二进制 BREP 和其他内核的同名格式不在支持范围内。
- 纯点线、无可用三角面的模型、内容与扩展名不符的文件会给出提示。单文件上限与宿主传输一致，均为 128 MiB。大文件受设备可用内存限制，实际可处理大小可能更小。
- 显示的是原曲面的三角化结果。网格可供主视窗浏览与测量，不恢复原设计参数、装配约束或工程标注。

## 接入约定

1. 主查看器的 `KantuScene` 导出已有的 `getOcct()`、`load(meshes, name)` 和 `refresh()`。
2. 在 `linked/studio/studio.js` 之后加载 `linked/studio/cad-import.js`。模块向 `KantuStudio.fileHandlers` 注册一个处理器。
3. 文件选择器将三个扩展名交给 `KantuStudio.openFile({name, bytes})`，其中 `bytes` 为 Uint8Array。
4. 处理器调用 `ReadIgesFile` 或 `ReadBrepFile`。先检查文件段、有限坐标、索引范围和三角形面积，再向主场景提交网格。失败时不清空原模型。

## 测试与复验

测试依赖 Python 3、Playwright Chromium 和 Pillow。样件在测试进程内按格式生成，未引入第三方模型，也不向工程写入样件。脚本原样提供所选目录下的静态文件，不注入额外脚本或替换加载器，不访问外部模型服务。

```sh
python3 -m pip install playwright pillow
python3 -m playwright install chromium
python3 -B tools/qa/cad-import.py
```

默认检查本工程的已集成主视窗。要比较两个构建，在同一条命令重复使用 `--viewer`，参数可以是工程根目录或其 `entry/src/main/resources/rawfile/viewer` 目录。

```sh
python3 -B tools/qa/cad-import.py --viewer ../integration --viewer ../public
```

| 生成的样件 | 预期尺寸（毫米） | 网格数量 | 三角面数 |
| --- | --- | ---: | ---: |
| 六张 128 型参数曲面组成的 IGES 盒体 | 30 × 20 × 10 | 6 | 12 |
| 1 × 2 × 3 英寸的 IGS 盒体 | 25.4 × 50.8 × 76.2 | 6 | 12 |
| 8 个顶点、12 条共享边、6 个面组成的 BREP 闭壳实体 | 7 × 9 × 12 | 1 | 12 |

测试检查实际主视窗的包围盒、相机投影、三角面提交数、画布截图像素和当前文件。两个构建的几何指纹必须一致。空文件、纯线框、扩展名错配、截断的 IGES、截断的 BREP、二进制数据这六种错误输入均须保留先前模型和当前文件，随后可以再次打开有效文件。

浏览器测试覆盖正式网页入口及其本地内核。鸿蒙系统文件选择器、原生文件传输和设备内存上限仍需真机检验。
