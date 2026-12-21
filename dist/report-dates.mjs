// Render human-readable British reporting dates; keep ISO values for filtering,
// machine-readable time attributes and CSV files.
export function formatReportDate(value,{alwaysYear=false,month='long',now=new Date()}={}){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return value||'Unavailable';
 const dt=new Date(value+'T00:00:00Z');
 if(Number.isNaN(dt.getTime())||dt.toISOString().slice(0,10)!==value)return value;
 const currentYear=new Intl.DateTimeFormat('en-GB',{year:'numeric',timeZone:'Europe/London'}).format(now);
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month,...(alwaysYear||value.slice(0,4)!==currentYear?{year:'numeric'}:{}),timeZone:'UTC'}).format(dt);
}
export function formatReportTimestamp(value){
 const dt=new Date(value);
 return value&&!Number.isNaN(dt.getTime())?dt.toLocaleString('en-GB',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/London'}):'Unavailable';
}
