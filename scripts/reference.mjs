// Emirates, their rules and the communities. Shared by the demo and the pilot.
// Escrow is required everywhere until counsel confirms an emirate does not need it: unknown means strict.
export const E = [
 ['dubai','Dubai','دبي','Dubai Land Department','دائرة الأراضي والأملاك في دبي','https://dubailand.gov.ae','Trakheesi',true,true,null,'Freehold in designated areas','تملك حر في مناطق محددة'],
 ['abu-dhabi','Abu Dhabi','أبوظبي','Abu Dhabi Real Estate Centre','مركز أبوظبي العقاري','https://www.adrec.gov.ae','Madhmoun',true,true,3,'Ownership in designated investment areas','تملك في المناطق الاستثمارية المحددة'],
 ['sharjah','Sharjah','الشارقة','Sharjah Real Estate Registration Department','دائرة التسجيل العقاري في الشارقة','https://u.ae/en/information-and-services/moving-to-the-uae/expatriates-buying-a-property-in-the-uae/buying-property-in-sharjah',null,false,true,null,'Usufruct of up to 100 years','حق انتفاع حتى 100 عام'],
 ['ajman','Ajman','عجمان','Department of Land and Real Estate Regulation','دائرة الأراضي والتنظيم العقاري','https://ajman.ae','Advertising permission',true,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
 ['umm-al-quwain','Umm Al Quwain','أم القيوين','Department of Land and Property','دائرة الأراضي والأملاك','https://u.ae',null,false,true,null,'Freehold in designated zones','تملك حر في مناطق محددة'],
 ['ras-al-khaimah','Ras Al Khaimah','رأس الخيمة','Real Estate Regulatory Administration, RAK Municipality','إدارة التنظيم العقاري، بلدية رأس الخيمة','https://mun.rak.ae','Advertising permission',true,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
 ['fujairah','Fujairah','الفجيرة','Fujairah Municipality (to be confirmed)','بلدية الفجيرة (قيد التأكيد)','https://u.ae',null,false,true,null,'Confirm with the authority','يرجى التأكد من الجهة المختصة'],
];

export const C = [
 ['dubai','dubai-marina','Dubai Marina','مرسى دبي',25.080,55.140,1900],['dubai','downtown-dubai','Downtown Dubai','وسط مدينة دبي',25.195,55.274,2400],['dubai','jumeirah-village-circle','Jumeirah Village Circle','قرية جميرا الدائرية',25.060,55.210,1250],['dubai','business-bay','Business Bay','الخليج التجاري',25.185,55.265,1950],['dubai','dubai-hills-estate','Dubai Hills Estate','دبي هيلز استيت',25.110,55.245,2050],
 ['abu-dhabi','yas-island','Yas Island','جزيرة ياس',24.490,54.605,1600],['abu-dhabi','al-reem-island','Al Reem Island','جزيرة الريم',24.497,54.405,1350],['abu-dhabi','saadiyat-island','Saadiyat Island','جزيرة السعديات',24.540,54.435,2300],
 ['sharjah','aljada','Aljada','الجادة',25.310,55.475,950],['sharjah','al-khan','Al Khan','الخان',25.327,55.365,800],
 ['ajman','al-nuaimiya','Al Nuaimiya','النعيمية',25.390,55.455,520],['ajman','al-rashidiya-ajman','Al Rashidiya','الراشدية',25.402,55.447,600],
 ['umm-al-quwain','al-salamah','Al Salamah','السلمة',25.500,55.590,480],['umm-al-quwain','umm-al-quwain-marina','Umm Al Quwain Marina','مرسى أم القيوين',25.555,55.565,620],
 ['ras-al-khaimah','al-marjan-island','Al Marjan Island','جزيرة المرجان',25.670,55.745,1700],['ras-al-khaimah','al-hamra-village','Al Hamra Village','قرية الحمراء',25.695,55.785,980],
 ['fujairah','al-faseel','Al Faseel','الفصيل',25.150,56.350,550],['fujairah','dibba','Dibba','دبا',25.590,56.260,500],
 // Added for brokers; the demo seed creates no listings here (no price level).
 ['dubai','palm-jumeirah','Palm Jumeirah','نخلة جميرا',25.112,55.139],
 ['dubai','jumeirah-lake-towers','Jumeirah Lake Towers','أبراج بحيرات جميرا',25.069,55.141],
 ['dubai','jumeirah-beach-residence','Jumeirah Beach Residence','جميرا بيتش ريزيدنس',25.078,55.134],
 ['dubai','dubai-creek-harbour','Dubai Creek Harbour','مرسى خور دبي',25.197,55.345],
 ['dubai','mohammed-bin-rashid-city','Mohammed Bin Rashid City','مدينة محمد بن راشد',25.16,55.3],
 ['dubai','arabian-ranches','Arabian Ranches','المرابع العربية',25.05,55.27],
 ['dubai','damac-hills','DAMAC Hills','داماك هيلز',25.03,55.25],
 ['dubai','dubai-south','Dubai South','دبي الجنوب',24.89,55.16],
 ['dubai','al-furjan','Al Furjan','الفرجان',25.026,55.148],
 ['dubai','dubai-silicon-oasis','Dubai Silicon Oasis','واحة دبي للسيليكون',25.12,55.38],
 ['dubai','difc','DIFC','مركز دبي المالي العالمي',25.212,55.28],
 ['dubai','city-walk','City Walk','سيتي ووك',25.207,55.262],
 ['dubai','town-square','Town Square','تاون سكوير',25.003,55.29],
];
export async function insertEmirates(c) {
  for (const e of E) await c.query('insert into emirates(code,name_en,name_ar,authority_en,authority_ar,authority_url,permit_name,permit_required,escrow_required_offplan,max_brokers_per_property,foreign_tenure_en,foreign_tenure_ar) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)', e);
}
export async function insertCommunities(c) {
  for (const x of C) await c.query('insert into communities(emirate,slug,name_en,name_ar,lat,lng) values ($1,$2,$3,$4,$5,$6) on conflict (slug) do nothing', x.slice(0, 6));
}
