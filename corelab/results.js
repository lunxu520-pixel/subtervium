"use strict";
globalThis.ResourceGuide={gas:SaltGuide,flood:FloodGuide,neural:NeuralGuide,reactive:ReactiveGuide,thermal:ThermalGuide};
globalThis.CoreView={mount(o){
 return ({gas:drawGas,flood:drawFlood,neural:drawNeural,reactive:drawReactive,thermal:drawThermal})[o.id](o);
}};
