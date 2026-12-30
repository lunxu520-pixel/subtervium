"use strict";
globalThis.ResourceGuide={wells:WellsGuide,mesh:MeshGuide,physics:PhysicsGuide,partition:PartitionGuide};
globalThis.TerraView={mount(o){
 return ({wells:drawWells,mesh:drawMesh,physics:drawPhysics,partition:drawPartition})[o.id](o);
}};
