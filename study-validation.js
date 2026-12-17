"use strict";
globalThis.studyCheck = function studyCheck(spec, values, language=0, field=false) {
  for(const [key,zh,en,unit,,min,max,kind] of spec.inputs){
    const x=values[key];
    if(!Number.isFinite(x)||x<min||x>max||(kind==="integer"&&!Number.isInteger(x))){
      const format=n=>Number(studyUnits.display(n,unit,field).toPrecision(8))+" "+studyUnits.label(unit,field);
      const integers=kind==="integer"?(language?" (integer)":"（整数）"):"";
      throw new RangeError((language?en+" must be within ":zh+"的允许范围为 ")+format(min)+" – "+format(max)+integers);
    }
  }
  const issue=spec.validate?.(values);
  if(issue)throw new RangeError(Array.isArray(issue)?issue[language]:String(issue));
  const result=spec.calc(values);
  if(!spec.outputs.every(o=>Number.isFinite(result[o[0]])))throw new RangeError(language?"This case has no finite solution within the model domain.":"此工况没有有限解，请检查模型范围。");
  return result;
};
