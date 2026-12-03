import * as D from "./domain";
/** The same active group membership is used by category lists and attendance. */
export function athleteInGroup(a:D.Athlete,categoryId:string,at=D.today()){
 return a.status==="Ativo"&&!!categoryId&&(D.athleteCategoryIds(a).includes(categoryId)||!!a.extras?.some(e=>e.categoryId===categoryId&&e.active&&e.start<=at));
}
