// The original plate remains the default domain. Other assets supply their
// own surface samples and real component adjacency before loading a save.
export const domain={count:6,cells:null,seams:null,polishCells:null,neighbours:null,itemId:'C001',grade:1};
export function setRepairDomain(next){
  Object.assign(domain,{count:6,cells:null,seams:null,polishCells:null,neighbours:null,itemId:'C001',grade:1},next);
}
