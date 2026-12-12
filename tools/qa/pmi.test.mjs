// SPDX-License-Identifier: GPL-3.0-or-later
// node --test tools/qa/pmi.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const viewer=new URL('../../entry/src/main/resources/rawfile/viewer/',import.meta.url);
globalThis.window=globalThis;
await import(new URL('linked/studio/pmi.js',viewer));
const {parse,readStep,current,clear}=KantuPMI;
const doc=(data,schema='AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF')=>`ISO-10303-21;HEADER;FILE_SCHEMA(('${schema}'));ENDSEC;DATA;${data}ENDSEC;END-ISO-10303-21;`;
const pmi=[
  "#9001=SHAPE_ASPECT('Hole','',#475,.T.);",
  "#9002=GEOMETRIC_ITEM_SPECIFIC_USAGE('','',#9001,#245,#40);",
  "#9003=DIMENSIONAL_SIZE(#9001,'diameter');",
  "#9004=DIMENSIONAL_CHARACTERISTIC_REPRESENTATION(#9003,#9005);",
  "#9005=SHAPE_DIMENSION_REPRESENTATION('',(#9006),#30);",
  "#9006=(LENGTH_MEASURE_WITH_UNIT() MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(LENGTH_MEASURE(1.4E+1),#34) REPRESENTATION_ITEM('nominal value'));",
  "#9007=PLUS_MINUS_TOLERANCE(#9008,#9003);",
  "#9008=TOLERANCE_VALUE(#9009,#9010);",
  "#9009=LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(-.01),#34);",
  "#9010=LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(+.02),#34);",
  "#9011=(GEOMETRIC_TOLERANCE('','',#9012,#9001) GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#9020)) POSITION_TOLERANCE());",
  "#9012=LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.03),#34);",
  "#9013=FLATNESS_TOLERANCE('','',#9012,#9001);",
].join('\n');
const geometry=[
  "#34=(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.));",
  "#30=(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNIT_ASSIGNED_CONTEXT((#34)) REPRESENTATION_CONTEXT('',''));",
  "#245=SHAPE_REPRESENTATION('',(#40),#30);",
  "#40=VERTEX_POINT('',#48); #48=CARTESIAN_POINT('',(2.,3.,4.));",
].join('\n');
test('AP242 复合尺寸与公差、真实来源与前向引用',()=>{
  const d=readStep(new TextEncoder().encode(doc(pmi+geometry)),'demo.step');
  assert.equal(current(),d); assert.equal(d.items.length,3);
  const [size,position,flat]=d.items;
  assert.equal(size.id,'#9003'); assert.equal(size.kind,'dimension');
  assert.deepEqual(size.values.map(m=>m.value),[14,-.01,.02]);
  assert.deepEqual(size.point,[2,3,4]);
  for(const id of ['#9002','#9001','#9006','#9004','#9005','#34','#40','#48']) assert.ok(size.sources.includes(id),id);
  assert.equal(position.entity,'POSITION_TOLERANCE'); assert.match(position.text,/位置度.*0.03 mm/);
  assert.match(flat.text,/平面度/); assert.deepEqual(flat.point,[2,3,4]);
  clear(); assert.equal(current(),null);
});
test('AP214 原样件无标注，内存追加显式测试记录后沿真实面边界定位',async()=>{
  for (const f of ['pin.step','r19.step']) {
    const raw=await readFile(new URL('assets/review/'+f,viewer));
    const blank=readStep(raw,f); assert.match(blank.schema,/^AUTOMOTIVE_DESIGN(?: [{] 1 0 10303 214 1 1 1 1 [}])?$/); assert.equal(blank.items.length,0);
    if(f==='pin.step') {
      const text=new TextDecoder().decode(raw);
      const fixture=pmi.replaceAll('#475','#4').replaceAll('#245','#10').replaceAll('#40','#17')
        .replaceAll('#34','#294').replaceAll('#30','#293').replaceAll('LENGTH_MEASURE(14.)','LENGTH_MEASURE(8.)');
      const marked=parse(text.slice(0,text.lastIndexOf('ENDSEC;'))+fixture+'ENDSEC;END-ISO-10303-21;',f);
      assert.equal(marked.items.length,3); const first=marked.items[0];
      assert.deepEqual(first.anchors[0].chain.slice(0,2),['#17','#18']);
      assert.ok(first.anchors[0].chain.length>=6); assert.ok(first.point.every(Number.isFinite));
      assert.ok(Math.hypot(...first.point.slice(0,2))<=4.001 && first.point[2]>=23.999 && first.point[2]<=36.001);
    }
  }
  assert.equal(current().items.length,0);
});
test('转义、字符串中的伪实体、文本位置和非毫米单位',()=>{
  const note="#70=AXIS2_PLACEMENT_3D('',#48,$,$); #71=TEXT_LITERAL('','A''B ; #12 \\X2\\5B545F84\\X0\\',#70,'',.RIGHT.,#98);";
  const d=parse(doc(geometry.replace('.MILLI.','$')+note+"/* #99=FLATNESS_TOLERANCE('','',#1,#40); */"));
  assert.equal(d.items.length,1);assert.equal(d.items[0].text,"A'B ; #12 孔径");
  assert.deepEqual(d.items[0].point,[2000,3000,4000]);
  assert.ok(!d.items[0].sources.includes('#12'));
  assert.equal(parse(doc("#55=PRODUCT('','#72=POSITION_TOLERANCE(''fake'');','',());")).items.length,0);
});
test('缺少关联、存在装配变换或单位不明时不生成定位',()=>{
  for(const source of [pmi,pmi+geometry.replace('#34=','#999='),pmi+geometry+"#92=MAPPED_ITEM('',#15,#24);"]) {
    const d=parse(doc(source)); assert.ok(d.items.length); assert.ok(d.items.every(m=>m.point===null)); assert.ok(d.warnings.length);
  }
  const broken=readStep(doc(pmi+geometry+geometry),'broken.step');
  assert.equal(broken.items.length,0); assert.equal(current(),broken); assert.ok(broken.warnings.length);
});
test('尺寸位置按两个形状关联定位，不能将一般几何尺寸误报为制造信息',()=>{
  const other="#9017=SHAPE_ASPECT('B','',#475,.T.);#9018=GEOMETRIC_ITEM_SPECIFIC_USAGE('','',#9017,#245,#48);";
  const d=parse(doc(geometry+other+pmi.replace("DIMENSIONAL_SIZE(#9001,'diameter')","DIMENSIONAL_LOCATION('distance',$,#9001,#9017)")));
  assert.deepEqual(d.items[0].anchors.map(a=>a.aspect),['#9001','#9017']);
  assert.equal(parse(doc(geometry+"#931=CIRCLE('',#88,12.5);#932=DESCRIPTIVE_REPRESENTATION_ITEM('length','100');")).items.length,0);
});
test('不把不完整实体、无关形状关系或未声明单位当作定位依据',()=>{
  const broken=parse(doc(geometry+"#80=FLATNESS_TOLERANCE(); #81=DIMENSIONAL_SIZE($,'hole');"));
  assert.equal(broken.items.length,0); assert.ok(broken.warnings.length);
  const joined="#89=SHAPE_ASPECT('Other','',#475,.T.); #90=SHAPE_ASPECT_RELATIONSHIP('other','',#89,#9001);";
  const other="#91=STRAIGHTNESS_TOLERANCE('','',#9012,#89);";
  const d=parse(doc(geometry+pmi+joined+other));
  assert.equal(d.items.find(i=>i.id==='#91').point,null);
  const raw=geometry.replace('#34=','#34=(LENGTH_UNIT() NAMED_UNIT(*) CONVERSION_BASED_UNIT(\'unit\',#9999));#98=');
  assert.equal(parse(doc(pmi+raw)).items[0].point,null);
});
test('英寸坐标根据明确给出的 STEP 换算值映射到毫米',()=>{
  const inches="#600=(LENGTH_UNIT() NAMED_UNIT(*) CONVERSION_BASED_UNIT('INCH',#601));#601=LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(25.4),#34);";
  const d=parse(doc(geometry.replace('CONTEXT((#34))','CONTEXT((#600))') +inches+pmi));
  const pt=d.items[0].point; assert.ok(pt.every((x,i)=>Math.abs(x-[50.8,76.2,101.6][i])<1e-7));
  assert.equal(d.items[0].values[0].unit,'mm');
});
const axes3=[
  "#801=CARTESIAN_POINT('',(1.,1.,0.)); #802=CARTESIAN_POINT('',(10.,20.,30.));",
  "#803=DIRECTION('',(0.,0.,1.)); #804=DIRECTION('',(0.,1.,0.));",
  "#805=AXIS2_PLACEMENT_3D('',#801,$,$); #806=AXIS2_PLACEMENT_3D('',#802,#803,#804);",
  "#807=ITEM_DEFINED_TRANSFORMATION('','',#805,#806); #808=SHAPE_REPRESENTATION('',(#806),#30);",
].join('');
const linked="#809=(REPRESENTATION_RELATIONSHIP('','',#245,#808) REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(#807) SHAPE_REPRESENTATION_RELATIONSHIP());";
test('AP242 装配平移及旋转，嵌套关系与重复实例',()=>{
  const d=parse(doc(geometry+pmi+axes3+linked));
  assert.deepEqual(d.items[0].point,[8,21,34]);assert.ok(d.items[0].sources.includes('#807'));
  const outer="#810=SHAPE_REPRESENTATION('',(#806),#30);#811=REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION('','',#808,#810,#807);";
  assert.deepEqual(parse(doc(geometry+pmi+axes3+linked+outer)).items[0].point,[-10,27,64]);
  const map="#820=REPRESENTATION_MAP(#805,#245);#821=CARTESIAN_TRANSFORMATION_OPERATOR_3D('','',$,$,#802,2.,$);#822=MAPPED_ITEM('',#820,#821);#823=SHAPE_REPRESENTATION('',(#822),#30);";
  const q=parse(doc(geometry+pmi+axes3+linked+map));
  assert.deepEqual(q.items[0].anchors.map(x=>x.point),[[8,21,34],[12,24,38]]);
});
test('退化装配坐标、缺失转换、循环及单位错误不生成位置',()=>{
  for(const scene of [axes3.replace('(0.,1.,0.)','(0.,0.,2.)')+linked,axes3+linked.replace('#807','#999'),
    axes3+linked.replace('#245,#808','#245,#245'),axes3.replace('#806),#30);','#806),#830);')+linked+"#830=(GLOBAL_UNIT_ASSIGNED_CONTEXT((#831)));#831=(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.FOOT.));"]) {
    const d=parse(doc(geometry+pmi+scene)); assert.equal(d.items[0].point,null); assert.ok(d.warnings.length);
  }
});
