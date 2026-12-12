// SPDX-License-Identifier: GPL-3.0-or-later
(() => {
  "use strict";
  const {sheet,button,bar,el,field,closeAll}=KantuUI;
  const formats=[
    ["直接打开","DWG · DXF","浏览原图用打开文件，编辑副本用绘图。另存 DWG 支持 R13、R14、2000，保留原件并核对转换清单。"],
    ["直接打开","PDF · DWFx","PDF 支持多页查看和表格、文字、矢量与扫描图复核。DWFx 只读取 XPS 二维固定页面。"],
    ["直接打开","STEP · STP · STPZ · IGES · IGS · BREP","STEP 和 IGES 会生成显示网格。无单位文本 BREP 按毫米，线框模型可能没有可显示的面。"],
    ["直接打开","STL · OBJ · GLB · glTF · 3MF · OFF · AMF","显示静态三角网格。GLB / glTF 按米读取，请把外部贴图和缓冲区放入同一 ZIP。"],
    ["直接打开","PLY · XYZ · VTK · VTP · WRL / VRML","支持静态网格、点云和逐点或逐面标量。无单位数据先按毫米，VRML 以米为单位。"],
    ["部分支持","DAE · 3DS · FBX","限可解码的静态几何。请核对导入单位和轴向。蒙皮、动画与外部依赖建议先烘焙为 GLB。"],
    ["部分支持","SLDPRT · SLDASM","优先读取已有显示数据。装配请同时选择相关文件，重建能力受版本和文档内容影响。"],
    ["部分支持","ZIP · 7Z · RAR","本机资料库支持 ZIP 及无压缩的普通 RAR4。7Z、压缩型 RAR 和 RAR5 请先用电脑离线转换为 ZIP。"],
    ["部分支持","DOCX · DOCM · XLSX · XLSM · PPTX · PPTM","查看可提取的正文和表格，不执行宏。原版式需要原办公软件或另存为 PDF。"],
    ["部分支持","DWT · DWS · LIN · PAT","绘图中的 CAD 资源库可读取通过 DWG 校验的模板和图层标准，也支持基础线型及填充图案。复杂线型、插件和完整制图标准需原应用。"],
    ["先转换","OCCT XBF · 精确实体交换","在电脑上使用 tools/shape-convert 做 STEP、IGES、文本 BREP 与 XBF 互转。手机只接收转换后的通用模型，不保留全部装配语义。"],
    ["先转换","IFC2X3 · IFC4 · 3DM","用公开源码内 tools/cad-exchange 在电脑转换为分件 GLB。Rhino 对象需要有可用的网格，裸曲面需先网格化。"],
    ["先转换","JT · X_T · SAT · CATPart · PRT · RVT · DWG 天正 T3","请让来源软件导出 STEP、GLB 或基础 DWG。代理图形提取无法保证完整恢复门窗、墙体和业务属性。"],
    ["先转换","KKF · BIN · DWF · EASM · EPRT · EDRW","专用审阅文件请用对应软件导出通用图纸。仅当 KKF 或 BIN 实际承载可解码 DWG 数据时可直接读取。二进制 DWF 请另存 DWFx。"],
    ["本机交换","KANTUREVIEW","开源审阅包包含图纸、批注、附件和可选历史。发送前请确认附件与历史的范围。"],
  ];
  function open(){
    const {body}=sheet("文件格式与转换");const search=field(body,"查格式，例如 IFC 或图纸后缀");const list=el("div");
    function render(){const query=search.value.trim().replace(/^\./,"").toLowerCase();list.replaceChildren();
      for(const [level,name,detail] of formats){if(![name,detail,level].join(" ").toLowerCase().includes(query))continue;
        list.append(el("strong",name),el("p",`${level} · ${detail}`));}
      if(!list.childElementCount)list.append(el("p","没有已核对的读取路径。请先导出通用格式，保留原件。"));
    }
    search.oninput=render;render();body.append(bar(button("打开图纸副本",()=>{closeAll();KantuStudio.drawing();}),button("打开转换工具",()=>KantuPlot.open(),true)),list);
  }
  KantuStudio.register("supported-files","文件格式与转换","按后缀查询直接打开、部分支持和需先转换的格式",open,"home");
})();
