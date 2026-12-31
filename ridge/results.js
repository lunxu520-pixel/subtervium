"use strict";
globalThis.ResourceGuide={crosswell:CrosswellGuide,network:NetworkGuide,twophase:TwophaseGuide,planar:PlanarGuide,seismic:SeismicGuide};
globalThis.TerraView={mount(o){
 return ({crosswell:drawCrosswell,network:drawNetwork,twophase:drawTwophase,planar:drawPlanar,seismic:drawSeismic})[o.id](o);
}};
