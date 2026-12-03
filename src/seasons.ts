import * as D from "./domain";
export const cohortName=(birthYear:number,season:number)=>`Sub-${season-birthYear+1} / Cat. ${birthYear}`;
export function reliableBirthYear(a:D.Athlete,season:number):number|null {
 const origin=Number(a.legacy?.birthYear); const dateYear=Number(a.birth.slice(0,4));
 if(a.birth&&(!D.validDate(a.birth)||a.birth>D.today()||(origin&&origin!==dateYear)))return null;
 const year=a.birth?dateYear:origin;
 return Number.isInteger(year)&&year>=1900&&year<=season?year:null;
}
export function changeSeason(s:D.State,year:number){
 if(!Number.isInteger(year)||year<2000||year>2100)throw new Error("Informe uma temporada entre 2000 e 2100.");
 const before=s.settings.season??2026;
 for(const c of s.categories)if(c.birthYear){if(c.birthYear>year)throw new Error("Temporada anterior ao nascimento de uma categoria.");c.name=cohortName(c.birthYear,year);c.minAge=Math.max(0,year-c.birthYear-1);c.maxAge=year-c.birthYear;}
 s.settings.season=year;D.log(s,"Atualização da temporada","season",before,year);
}
export function initializeCohorts(s:D.State){
 if(s.settings.cohortInitialized)return false;
 const season=s.settings.season??2026;let assigned=0;
 for(const a of s.athletes){
  if(D.isClassified(a))continue;
  const year=reliableBirthYear(a,season);if(year===null)continue;
  // Preserve categories deliberately assigned by the secretary.
  const prior=s.categories.find(c=>c.id===a.categoryId);
  if(prior&&!/^Nascidos em \d{4}$/.test(prior.name)&&!prior.birthYear)continue;
  let c=s.categories.find(c=>c.birthYear===year)||s.categories.find(c=>c.name===`Nascidos em ${year}`&&!c.parentId);
  if(!c){c={id:D.uid(),name:cohortName(year,season),birthYear:year,active:true,minAge:Math.max(0,season-year-1),maxAge:season-year,teacher:"",schedule:"",location:"",notes:"",parentId:""};s.categories.push(c);}
  c.birthYear=year;c.name=cohortName(year,season);c.minAge=Math.max(0,season-year-1);c.maxAge=season-year;
  a.categoryId=c.id;a.categoryConfirmed=true;assigned++;
 }
 if(!assigned)return false;
 s.settings.season=season;s.settings.cohortInitialized=true;D.log(s,"Classificação inicial por ano de nascimento","cohorts",null,{season,assigned});return true;
}

export function compareCategories(a:D.Category,b:D.Category){
 const sub=(c:D.Category)=>{const match=/^sub[\s-]*(\d+)/i.exec(c.name.trim());return match?Number(match[1]):null;};
 const left=sub(a),right=sub(b);
 if(left!==null&&right!==null&&left!==right)return left-right;
 if(left!==null&&right===null)return -1;
 if(right!==null&&left===null)return 1;
 return (b.birthYear||0)-(a.birthYear||0)||a.minAge-b.minAge||a.name.localeCompare(b.name,"pt-BR",{numeric:true});
}
