/*
 * U.S. medical schools
 * ====================
 * MD = allopathic, DO = osteopathic. Three pieces of data:
 *   window.FOCUS    mission themes ("tags") a school can have, with a label and
 *                   a description; they drive which questions a school gets
 *   window.STATES   for each state: its name (n) and health issues worth knowing
 *   window.SCHOOLS  one object per school, built from the compact ROWS table
 *
 * Mission summaries are short paraphrases of each school's publicly stated
 * focus, written for interview prep. Always confirm details on the school's
 * own website.
 *
 * To add a school, add a row to ROWS (grouped by state) using tags from FOCUS.
 */

// Mission themes. The key is the tag used in ROWS.
window.FOCUS = {
  rural:        { label: "Rural health", desc: "Training physicians for small towns, farms and frontier communities." },
  underserved:  { label: "Medically underserved", desc: "Caring for low-income, uninsured and medically underserved communities." },
  primary:      { label: "Primary care", desc: "Family medicine, internal medicine, pediatrics and generalist careers." },
  research:     { label: "Research & discovery", desc: "Physician-scientists, biomedical research and academic medicine." },
  border:       { label: "Border & Hispanic health", desc: "U.S.–Mexico border communities, Spanish-speaking and Latino patients." },
  native:       { label: "Native American health", desc: "Partnership with tribal nations and American Indian/Alaska Native communities." },
  military:     { label: "Military & veterans", desc: "Service members, veterans and military medicine." },
  faith:        { label: "Faith-based mission", desc: "Religious heritage shaping service, ethics and care of the whole person." },
  hbcu:         { label: "HBCU legacy", desc: "Historically Black institution focused on health equity for Black communities." },
  global:       { label: "Global health", desc: "International health, global outreach and medical missions." },
  innovation:   { label: "Innovation & technology", desc: "Engineering, AI, value-based care and redesigning health systems." },
  community:    { label: "Community-based training", desc: "Learning in regional campuses and community hospitals rather than one academic center." },
  appalachia:   { label: "Appalachian health", desc: "Appalachian communities, coal country and the opioid crisis." },
  equity:       { label: "Health equity", desc: "Diversity, inclusion and closing gaps in health outcomes." },
  island:       { label: "Pacific & Native Hawaiian health", desc: "Native Hawaiian, Pacific Islander and island communities." },
  publichealth: { label: "Population health & policy", desc: "Public health, prevention, health policy and advocacy." },
  humanism:     { label: "Humanism & whole person", desc: "Compassion, wellness, the arts and treating the whole person." },
  service:      { label: "Service & social mission", desc: "Service learning, student-run clinics and social accountability." },
  leadership:   { label: "Leadership", desc: "Developing leaders in medicine, health systems and communities." },
  team:         { label: "Interprofessional teamwork", desc: "Learning alongside nursing, pharmacy and other health professions." },
};

// State health context: issues interviewers may expect you to know about the communities a school serves.
window.STATES = {
  AL: { n: "Alabama", issues: ["high rates of diabetes, hypertension and stroke in the Black Belt", "rural hospital closures", "one of the highest infant mortality rates in the U.S.", "no Medicaid expansion leaving a coverage gap"] },
  AZ: { n: "Arizona", issues: ["extreme heat-related illness", "health disparities in tribal nations such as the Navajo Nation", "border and immigrant health", "a shortage of physicians in rural counties"] },
  AR: { n: "Arkansas", issues: ["high maternal mortality", "rural physician shortages", "high obesity and heart disease rates", "limited access to specialty care outside Little Rock"] },
  CA: { n: "California", issues: ["homelessness and housing insecurity", "immigrant and undocumented patients' access to care", "wildfire smoke and climate-related illness", "large language diversity among patients", "Central Valley physician shortages"] },
  CO: { n: "Colorado", issues: ["mountain and rural access to care", "behavioral health and suicide rates", "high-altitude and outdoor injuries", "rising cost of living affecting the health workforce"] },
  CT: { n: "Connecticut", issues: ["stark health gaps between wealthy suburbs and cities like Hartford and New Haven", "opioid overdoses", "an aging population", "high cost of care"] },
  DC: { n: "Washington, D.C.", issues: ["large life-expectancy gaps between wards", "high HIV prevalence", "maternal health disparities among Black women", "gun violence"] },
  FL: { n: "Florida", issues: ["a large older-adult population", "hurricane preparedness and disaster medicine", "immigrant and Caribbean communities", "no Medicaid expansion", "heat and climate-related illness"] },
  GA: { n: "Georgia", issues: ["rural hospital closures in south Georgia", "high maternal mortality", "a coverage gap from limited Medicaid expansion", "physician shortages outside metro Atlanta"] },
  HI: { n: "Hawaii", issues: ["health disparities among Native Hawaiians and Pacific Islanders", "access to care on neighbor islands", "very high cost of living", "a shortage of physicians across the islands"] },
  ID: { n: "Idaho", issues: ["one of the lowest physician-to-population ratios in the U.S.", "frontier and rural access", "mental health and suicide", "long distances to specialty care"] },
  IL: { n: "Illinois", issues: ["life-expectancy gaps across Chicago neighborhoods", "gun violence and trauma", "rural downstate hospital closures", "lead exposure"] },
  IN: { n: "Indiana", issues: ["high smoking rates", "opioid overdoses", "infant mortality", "rural physician shortages"] },
  IA: { n: "Iowa", issues: ["rural physician and obstetric shortages", "an aging farm population", "agricultural injuries and exposures", "growing immigrant communities in meatpacking towns"] },
  KS: { n: "Kansas", issues: ["frontier counties with no physician", "rural hospital financial strain", "an aging population", "agricultural health"] },
  KY: { n: "Kentucky", issues: ["high cancer and lung disease rates in Appalachia", "the opioid epidemic", "high smoking rates", "rural access to care"] },
  LA: { n: "Louisiana", issues: ["high rates of chronic disease and obesity", "hurricane and flood disasters", "industrial pollution along 'Cancer Alley'", "maternal health disparities"] },
  ME: { n: "Maine", issues: ["the oldest median age in the U.S.", "rural and island access to care", "opioid use disorder", "long winters and isolation"] },
  MD: { n: "Maryland", issues: ["health gaps in Baltimore neighborhoods", "the state's unique all-payer hospital model", "opioid overdoses", "rural Eastern Shore and western Maryland access"] },
  MA: { n: "Massachusetts", issues: ["high cost of care despite near-universal coverage", "opioid overdoses", "immigrant communities in cities like Lawrence and Boston", "racial gaps in outcomes"] },
  MI: { n: "Michigan", issues: ["health gaps in Detroit and Flint", "the lasting effects of the Flint water crisis", "rural Upper Peninsula access", "opioid use"] },
  MN: { n: "Minnesota", issues: ["large racial disparities despite strong overall health", "Somali, Hmong and other immigrant communities", "rural and tribal health", "an aging population"] },
  MS: { n: "Mississippi", issues: ["the highest rates of several chronic diseases in the U.S.", "high infant and maternal mortality", "rural hospital closures", "no Medicaid expansion"] },
  MO: { n: "Missouri", issues: ["rural Ozark access to care", "gun violence in St. Louis and Kansas City", "infant mortality disparities", "opioid overdoses"] },
  MT: { n: "Montana", issues: ["frontier counties hours from a hospital", "health disparities on reservations", "suicide rates among the highest in the U.S.", "physician shortages"] },
  NE: { n: "Nebraska", issues: ["rural and frontier physician shortages", "agricultural injuries", "growing refugee and immigrant communities", "an aging rural population"] },
  NV: { n: "Nevada", issues: ["one of the lowest physician-to-population ratios in the U.S.", "mental health care shortages", "a fast-growing population", "rural and tribal access"] },
  NH: { n: "New Hampshire", issues: ["rural access in the North Country", "opioid overdoses", "an aging population", "mental health care shortages"] },
  NJ: { n: "New Jersey", issues: ["health gaps in cities like Newark and Camden", "very diverse immigrant populations", "high cost of care", "opioid overdoses"] },
  NM: { n: "New Mexico", issues: ["health needs in Native American communities", "rural and frontier access", "border health", "high rates of poverty and substance use"] },
  NY: { n: "New York", issues: ["neighborhood health gaps across New York City", "immigrant and multilingual patients", "rural upstate physician shortages", "homelessness and housing"] },
  NC: { n: "North Carolina", issues: ["rural eastern counties with persistent poverty", "physician shortages outside major cities", "hurricane recovery", "Medicaid expansion enrollment"] },
  ND: { n: "North Dakota", issues: ["frontier and rural access", "health disparities in tribal nations", "harsh winters and isolation", "an oil-industry workforce with occupational injuries"] },
  OH: { n: "Ohio", issues: ["the opioid epidemic", "infant mortality in cities like Cleveland and Columbus", "Appalachian southeast Ohio access", "smoking-related disease"] },
  OK: { n: "Oklahoma", issues: ["among the worst overall health outcomes in the U.S.", "tribal health in partnership with sovereign nations", "rural physician shortages", "high rates of heart disease"] },
  OR: { n: "Oregon", issues: ["homelessness and addiction", "rural and frontier eastern Oregon access", "wildfire smoke", "behavioral health shortages"] },
  PA: { n: "Pennsylvania", issues: ["health gaps in Philadelphia neighborhoods", "the opioid epidemic", "rural central Pennsylvania access", "an aging population"] },
  PR: { n: "Puerto Rico", issues: ["physicians leaving for the mainland", "hurricane recovery and fragile infrastructure", "high diabetes and chronic disease rates", "lower federal Medicaid funding than U.S. states"] },
  RI: { n: "Rhode Island", issues: ["opioid overdoses", "health gaps in Providence neighborhoods", "large Latino and immigrant communities", "an aging population"] },
  SC: { n: "South Carolina", issues: ["rural 'Corridor of Shame' counties with poor access", "stroke and heart disease", "no Medicaid expansion", "maternal health disparities"] },
  SD: { n: "South Dakota", issues: ["health disparities on reservations such as Pine Ridge", "frontier access", "rural physician shortages", "high suicide rates"] },
  TN: { n: "Tennessee", issues: ["Appalachian east Tennessee access", "the opioid epidemic", "rural hospital closures", "no Medicaid expansion"] },
  TX: { n: "Texas", issues: ["the highest uninsured rate in the U.S.", "border health in the Rio Grande Valley", "rural hospital closures across West and East Texas", "extreme heat and hurricanes", "fast-growing Hispanic communities"] },
  UT: { n: "Utah", issues: ["a young population with large families", "high rates of youth suicide", "rural and tribal access in southern Utah", "air quality along the Wasatch Front"] },
  VT: { n: "Vermont", issues: ["rural access and long distances to care", "an aging population", "opioid use disorder", "workforce shortages"] },
  VA: { n: "Virginia", issues: ["Appalachian southwest Virginia access", "health gaps between northern Virginia and rural counties", "military and veteran communities", "opioid overdoses"] },
  WA: { n: "Washington", issues: ["rural eastern Washington access", "agricultural and farmworker health", "homelessness in Seattle", "tribal health"] },
  WV: { n: "West Virginia", issues: ["the highest overdose death rate in the U.S.", "black lung and coal-related disease", "high rates of diabetes and obesity", "rural Appalachian access"] },
  WI: { n: "Wisconsin", issues: ["some of the largest Black–white health gaps in the U.S., especially in Milwaukee", "rural northern Wisconsin access", "dairy farm health", "alcohol use"] },
};

// One row per school, as a compact array:
// [id, name, short name, city, state, type, public(1)/private(0), "space-separated focus tags", mission summary]
// The id is used in URLs (#/school/<id>) and in question ids, so don't change existing ids.
const ROWS = [
  // ---------------- Alabama ----------------
  ["uab", "University of Alabama at Birmingham Marnix E. Heersink School of Medicine", "UAB Heersink", "Birmingham", "AL", "MD", 1, "research underserved rural equity", "A major academic research center that also trains physicians for rural and underserved Alabama, including through its Rural Medicine program."],
  ["usa", "University of South Alabama Frederick P. Whiddon College of Medicine", "South Alabama", "Mobile", "AL", "MD", 1, "community primary underserved", "Focuses on educating physicians for the Gulf Coast and the state of Alabama, with strong ties to its regional health system."],
  ["acom", "Alabama College of Osteopathic Medicine", "ACOM", "Dothan", "AL", "DO", 0, "rural primary community", "Trains osteopathic physicians to serve the rural Wiregrass region and the medically underserved Southeast."],
  ["vcom-auburn", "Edward Via College of Osteopathic Medicine – Auburn", "VCOM-Auburn", "Auburn", "AL", "DO", 0, "rural primary global underserved", "Prepares physicians for rural and medically underserved communities of the Southeast, with global medical outreach."],
  // ---------------- Arizona ----------------
  ["uatucson", "University of Arizona College of Medicine – Tucson", "UA Tucson", "Tucson", "AZ", "MD", 1, "border native rural research", "Serves southern Arizona's border, rural and tribal communities while conducting major research."],
  ["uaphx", "University of Arizona College of Medicine – Phoenix", "UA Phoenix", "Phoenix", "AZ", "MD", 1, "underserved community equity", "An urban campus focused on Arizona's fast-growing population and its underserved communities."],
  ["asu", "ASU John Shufeldt School of Medicine and Medical Engineering", "ASU Shufeldt", "Phoenix", "AZ", "MD", 1, "innovation research leadership", "A new school integrating medicine with engineering and technology to redesign how care is delivered."],
  ["atsu-soma", "A.T. Still University School of Osteopathic Medicine in Arizona", "ATSU-SOMA", "Mesa", "AZ", "DO", 0, "underserved community primary service", "Trains students at community health centers nationwide to serve medically underserved populations."],
  ["azcom", "Midwestern University Arizona College of Osteopathic Medicine", "AZCOM", "Glendale", "AZ", "DO", 0, "primary team community", "Educates osteopathic physicians in an interprofessional health sciences campus serving the Southwest."],
  // ---------------- Arkansas ----------------
  ["uams", "University of Arkansas for Medical Sciences College of Medicine", "UAMS", "Little Rock", "AR", "MD", 1, "rural primary research", "Arkansas's only public academic medical center, with regional campuses to address rural physician shortages."],
  ["walton", "Alice L. Walton School of Medicine", "Alice Walton SOM", "Bentonville", "AR", "MD", 0, "humanism innovation primary", "A new school built around 'whole health': prevention, wellness, nutrition, the arts and humanities alongside medicine."],
  ["arcom", "Arkansas College of Osteopathic Medicine", "ARCOM", "Fort Smith", "AR", "DO", 0, "rural primary community", "Serves the Arkansas River Valley and surrounding rural region with osteopathic physicians."],
  ["nyitcom-ar", "NYIT College of Osteopathic Medicine at Arkansas State University", "NYITCOM-Arkansas", "Jonesboro", "AR", "DO", 0, "rural primary underserved", "Focuses on the Mississippi Delta, one of the most medically underserved regions in the U.S."],
  // ---------------- California ----------------
  ["ucla", "David Geffen School of Medicine at UCLA", "UCLA Geffen", "Los Angeles", "CA", "MD", 1, "research equity leadership underserved", "Research-intensive public school with programs such as PRIME for leaders in underserved communities."],
  ["ucsf", "University of California, San Francisco School of Medicine", "UCSF", "San Francisco", "CA", "MD", 1, "research equity publichealth", "A leading research school committed to health equity, with PRIME-US and San Joaquin Valley programs."],
  ["ucsd", "University of California San Diego School of Medicine", "UC San Diego", "La Jolla", "CA", "MD", 1, "research border equity", "Research-focused, with a PRIME program in health equity and service to the San Diego–Tijuana border region."],
  ["ucdavis", "University of California, Davis School of Medicine", "UC Davis", "Sacramento", "CA", "MD", 1, "rural primary equity community", "Known for its focus on rural and underserved Northern California, including the Rural-PRIME and Tribal Health programs."],
  ["uci", "University of California, Irvine School of Medicine", "UC Irvine", "Irvine", "CA", "MD", 1, "research equity innovation", "Combines research and innovation with PRIME-LC, a program for Latino community health."],
  ["ucr", "University of California, Riverside School of Medicine", "UC Riverside", "Riverside", "CA", "MD", 1, "underserved primary community equity", "Created to expand the physician workforce in the medically underserved Inland Empire."],
  ["stanford", "Stanford University School of Medicine", "Stanford", "Stanford", "CA", "MD", 0, "research innovation leadership", "Trains physician-scientists and leaders who drive biomedical discovery and innovation."],
  ["usc", "Keck School of Medicine of USC", "USC Keck", "Los Angeles", "CA", "MD", 0, "research underserved community", "Trains at Los Angeles General, one of the largest public hospitals in the U.S., serving diverse urban communities."],
  ["llu", "Loma Linda University School of Medicine", "Loma Linda", "Loma Linda", "CA", "MD", 0, "faith global humanism", "A Seventh-day Adventist school whose motto is 'to make man whole,' with strong global mission work."],
  ["kpsom", "Kaiser Permanente Bernard J. Tyson School of Medicine", "Kaiser Permanente SOM", "Pasadena", "CA", "MD", 0, "equity innovation team publichealth", "Built inside an integrated health system to teach team-based, equitable, population-focused care."],
  ["cdu", "Charles R. Drew University of Medicine and Science College of Medicine", "Charles R. Drew", "Los Angeles", "CA", "MD", 0, "hbcu underserved equity service", "A historically Black graduate institution serving South Los Angeles and underserved communities."],
  ["cnucom", "California Northstate University College of Medicine", "California Northstate", "Elk Grove", "CA", "MD", 0, "primary community service", "Trains physicians to serve the Sacramento region and Northern California."],
  ["cusm", "California University of Science and Medicine", "CUSM", "Colton", "CA", "MD", 0, "underserved primary community", "Focused on the medically underserved Inland Empire through community-based training."],
  ["tucom-ca", "Touro University California College of Osteopathic Medicine", "Touro California", "Vallejo", "CA", "DO", 0, "primary underserved publichealth", "Emphasizes primary care and public health for underserved Northern California communities."],
  ["westernu", "Western University of Health Sciences College of Osteopathic Medicine of the Pacific", "WesternU COMP", "Pomona", "CA", "DO", 0, "primary team humanism", "A humanistic, interprofessional campus training osteopathic physicians for Southern California."],
  ["chsu", "California Health Sciences University College of Osteopathic Medicine", "CHSU", "Clovis", "CA", "DO", 0, "rural underserved primary community", "Created to address the severe physician shortage in California's Central Valley."],
  // ---------------- Colorado ----------------
  ["cu", "University of Colorado School of Medicine", "CU Anschutz", "Aurora", "CO", "MD", 1, "research rural equity", "A research leader with tracks for rural Colorado (CU-Rural) and urban underserved communities."],
  ["rvu-co", "Rocky Vista University College of Osteopathic Medicine – Colorado", "Rocky Vista Colorado", "Parker", "CO", "DO", 0, "rural military primary", "Trains osteopathic physicians for the Mountain West, with a strong military medicine program."],
  ["uncocom", "University of Northern Colorado College of Osteopathic Medicine", "UNC Osteopathic", "Greeley", "CO", "DO", 1, "rural primary community", "A new public osteopathic school addressing rural and northern Colorado physician shortages."],
  // ---------------- Connecticut ----------------
  ["yale", "Yale School of Medicine", "Yale", "New Haven", "CT", "MD", 0, "research leadership", "Known for the 'Yale System' of self-directed learning and a required research thesis."],
  ["uconn", "University of Connecticut School of Medicine", "UConn", "Farmington", "CT", "MD", 1, "research community underserved", "Connecticut's public medical school, serving the state and Hartford's urban communities."],
  ["netter", "Frank H. Netter MD School of Medicine at Quinnipiac University", "Quinnipiac Netter", "North Haven", "CT", "MD", 0, "primary team service", "Emphasizes primary care, interprofessional education and service to the community."],
  // ---------------- D.C. ----------------
  ["georgetown", "Georgetown University School of Medicine", "Georgetown", "Washington", "DC", "MD", 0, "faith service humanism publichealth", "A Jesuit school centered on cura personalis, care of the whole person, and service to others."],
  ["gwu", "George Washington University School of Medicine and Health Sciences", "GW", "Washington", "DC", "MD", 0, "publichealth leadership underserved", "Uses its location in the capital to train physicians in health policy, advocacy and service to D.C."],
  ["howard", "Howard University College of Medicine", "Howard", "Washington", "DC", "MD", 0, "hbcu equity underserved service", "A historically Black college of medicine committed to training physicians who serve underserved communities."],
  // ---------------- Florida ----------------
  ["uf", "University of Florida College of Medicine", "UF", "Gainesville", "FL", "MD", 1, "research rural primary", "A large public research school serving Florida, including rural north-central communities."],
  ["usf", "University of South Florida Morsani College of Medicine", "USF Morsani", "Tampa", "FL", "MD", 1, "leadership research innovation", "Emphasizes leadership development and innovation through programs such as SELECT."],
  ["miami", "University of Miami Miller School of Medicine", "UM Miller", "Miami", "FL", "MD", 0, "research global underserved equity", "Trains at Jackson Memorial, serving Miami's diverse immigrant, Caribbean and Latin American communities."],
  ["fsu", "Florida State University College of Medicine", "FSU", "Tallahassee", "FL", "MD", 1, "community rural primary underserved", "A community-based school that trains in regional campuses for rural, elder and underserved Floridians."],
  ["ucf", "University of Central Florida College of Medicine", "UCF", "Orlando", "FL", "MD", 1, "research innovation community", "A young school in Orlando's Medical City focused on research and innovation."],
  ["fiu", "Florida International University Herbert Wertheim College of Medicine", "FIU Wertheim", "Miami", "FL", "MD", 1, "underserved equity community service", "Known for NeighborhoodHELP, in which students care for underserved households across Miami-Dade."],
  ["fau", "Florida Atlantic University Charles E. Schmidt College of Medicine", "FAU Schmidt", "Boca Raton", "FL", "MD", 1, "community humanism", "A community-based school in South Florida with a focus on the patient-physician relationship."],
  ["nsu-md", "Nova Southeastern University Dr. Kiran C. Patel College of Allopathic Medicine", "NSU Patel MD", "Fort Lauderdale", "FL", "MD", 0, "team innovation community", "Uses a team- and case-based curriculum on a large interprofessional health campus."],
  ["nsu-do", "Nova Southeastern University Dr. Kiran C. Patel College of Osteopathic Medicine", "NSU KPCOM", "Fort Lauderdale", "FL", "DO", 0, "primary underserved global", "Trains osteopathic physicians for primary care and underserved communities in Florida and abroad."],
  ["lecom-fl", "Lake Erie College of Osteopathic Medicine – Bradenton", "LECOM Bradenton", "Bradenton", "FL", "DO", 0, "primary community", "Uses efficient, learner-centered pathways to train primary care osteopathic physicians."],
  ["ocom", "Orlando College of Osteopathic Medicine", "OCOM", "Winter Garden", "FL", "DO", 0, "primary underserved community", "A newer school training osteopathic physicians for Central Florida's underserved communities."],
  ["burrell-fl", "Burrell College of Osteopathic Medicine – Florida", "Burrell Florida", "Melbourne", "FL", "DO", 0, "underserved primary community", "Extends Burrell's mission of serving diverse, underserved populations to Florida's Space Coast."],
  // ---------------- Georgia ----------------
  ["emory", "Emory University School of Medicine", "Emory", "Atlanta", "GA", "MD", 0, "research underserved", "A research leader whose students train at Grady, Atlanta's major safety-net hospital."],
  ["msm", "Morehouse School of Medicine", "Morehouse SOM", "Atlanta", "GA", "MD", 0, "hbcu equity primary underserved", "A historically Black school known for its social mission and producing primary care physicians for underserved communities."],
  ["mcg", "Medical College of Georgia at Augusta University", "MCG", "Augusta", "GA", "MD", 1, "community rural research", "Georgia's public medical school, with regional campuses across the state."],
  ["mercer", "Mercer University School of Medicine", "Mercer", "Macon", "GA", "MD", 0, "rural primary underserved community", "Created to educate physicians for rural and medically underserved Georgia."],
  ["uga", "University of Georgia School of Medicine", "UGA", "Athens", "GA", "MD", 1, "rural primary community", "A new public school focused on growing Georgia's physician workforce, especially in rural areas."],
  ["pcom-ga", "Philadelphia College of Osteopathic Medicine – Georgia", "PCOM Georgia", "Suwanee", "GA", "DO", 0, "primary community", "Trains osteopathic physicians for primary care in Georgia and the Southeast."],
  ["pcom-sga", "Philadelphia College of Osteopathic Medicine – South Georgia", "PCOM South Georgia", "Moultrie", "GA", "DO", 0, "rural primary underserved", "Located in rural south Georgia to address the region's serious physician shortage."],
  // ---------------- Hawaii ----------------
  ["jabsom", "University of Hawai'i John A. Burns School of Medicine", "JABSOM", "Honolulu", "HI", "MD", 1, "island equity primary community", "Serves Hawai'i and the Pacific, with a focus on Native Hawaiian and Pacific Islander health."],
  // ---------------- Idaho ----------------
  ["icom", "Idaho College of Osteopathic Medicine", "ICOM", "Meridian", "ID", "DO", 0, "rural primary", "Addresses Idaho and the Mountain West's severe physician shortage, especially in rural areas."],
  // ---------------- Illinois ----------------
  ["northwestern", "Northwestern University Feinberg School of Medicine", "Northwestern Feinberg", "Chicago", "IL", "MD", 0, "research leadership", "A research-intensive school in downtown Chicago that trains leaders in medicine."],
  ["uchicago", "University of Chicago Pritzker School of Medicine", "UChicago Pritzker", "Chicago", "IL", "MD", 0, "research underserved equity", "Combines research excellence with service to Chicago's South Side."],
  ["rush", "Rush Medical College", "Rush", "Chicago", "IL", "MD", 0, "underserved equity community", "Committed to improving health on Chicago's West Side, where life expectancy gaps are stark."],
  ["loyola", "Loyola University Chicago Stritch School of Medicine", "Loyola Stritch", "Maywood", "IL", "MD", 0, "faith humanism service", "A Jesuit school emphasizing care of the whole person, ethics and service."],
  ["uic", "University of Illinois College of Medicine", "UIC", "Chicago", "IL", "MD", 1, "underserved rural equity", "One of the largest medical schools in the U.S., with campuses in Chicago, Peoria and Rockford and rural and urban programs."],
  ["rfu", "Rosalind Franklin University Chicago Medical School", "Chicago Medical School", "North Chicago", "IL", "MD", 0, "team service", "Emphasizes interprofessional education and service across the health professions."],
  ["siu", "Southern Illinois University School of Medicine", "SIU", "Springfield", "IL", "MD", 1, "rural primary community", "Focused on the health needs of central and southern Illinois, much of it rural."],
  ["carle", "Carle Illinois College of Medicine", "Carle Illinois", "Urbana", "IL", "MD", 1, "innovation research", "The first engineering-based medical school, training physician-innovators."],
  ["ccom", "Midwestern University Chicago College of Osteopathic Medicine", "CCOM", "Downers Grove", "IL", "DO", 0, "primary team", "One of the oldest osteopathic schools, training physicians on an interprofessional campus."],
  ["ilcom", "Illinois College of Osteopathic Medicine (The Chicago School)", "Illinois COM", "Chicago", "IL", "DO", 0, "underserved primary equity", "A new osteopathic school focused on underserved urban communities."],
  // ---------------- Indiana ----------------
  ["iu", "Indiana University School of Medicine", "IU", "Indianapolis", "IN", "MD", 1, "community rural research", "The largest MD school in the U.S., with campuses across Indiana to serve every region of the state."],
  ["marian", "Marian University Tom and Julie Wood College of Osteopathic Medicine", "Marian", "Indianapolis", "IN", "DO", 0, "faith primary underserved", "A Catholic Franciscan school focused on primary care and Indiana's underserved."],
  // ---------------- Iowa ----------------
  ["iowa", "University of Iowa Roy J. and Lucille A. Carver College of Medicine", "Iowa Carver", "Iowa City", "IA", "MD", 1, "research rural", "Iowa's public academic medical center, with a rural Iowa scholars program."],
  ["dmu", "Des Moines University College of Osteopathic Medicine", "DMU", "West Des Moines", "IA", "DO", 0, "primary global rural", "A long-established osteopathic school with strong primary care and global health programs."],
  // ---------------- Kansas ----------------
  ["ku", "University of Kansas School of Medicine", "KU", "Kansas City", "KS", "MD", 1, "rural community research", "Trains physicians across Kansas City, Wichita and a small rural campus in Salina."],
  ["khsc", "Kansas Health Science Center Kansas College of Osteopathic Medicine", "KansasCOM", "Wichita", "KS", "DO", 0, "rural primary", "A new school addressing rural Kansas's physician shortage."],
  // ---------------- Kentucky ----------------
  ["uk", "University of Kentucky College of Medicine", "UK", "Lexington", "KY", "MD", 1, "appalachia rural research", "Kentucky's flagship school, with a focus on Appalachian and rural health and a rural campus in Morehead."],
  ["louisville", "University of Louisville School of Medicine", "Louisville", "Louisville", "KY", "MD", 1, "underserved community research", "Serves urban Louisville and the state, including through its safety-net hospital."],
  ["kycom", "University of Pikeville Kentucky College of Osteopathic Medicine", "KYCOM", "Pikeville", "KY", "DO", 0, "appalachia rural primary", "Located in the heart of Appalachia to train physicians for the region's mountain communities."],
  // ---------------- Louisiana ----------------
  ["lsu-no", "LSU Health New Orleans School of Medicine", "LSU New Orleans", "New Orleans", "LA", "MD", 1, "community rural underserved", "Louisiana's largest public medical school, serving communities statewide."],
  ["lsu-shv", "LSU Health Shreveport School of Medicine", "LSU Shreveport", "Shreveport", "LA", "MD", 1, "rural underserved", "Serves north Louisiana's rural and underserved population."],
  ["tulane", "Tulane University School of Medicine", "Tulane", "New Orleans", "LA", "MD", 0, "publichealth service research", "Strong ties to public health and community service in New Orleans."],
  ["xavier", "Xavier Ochsner College of Medicine", "Xavier Ochsner", "New Orleans", "LA", "MD", 0, "hbcu faith equity underserved", "A new MD school at a Catholic HBCU, recruiting its first class for 2027, focused on health equity in Louisiana."],
  ["vcom-la", "Edward Via College of Osteopathic Medicine – Louisiana", "VCOM-Louisiana", "Monroe", "LA", "DO", 0, "rural underserved primary global", "Serves the rural, underserved Mississippi Delta region of Louisiana."],
  // ---------------- Maine ----------------
  ["unecom", "University of New England College of Osteopathic Medicine", "UNECOM", "Biddeford", "ME", "DO", 0, "rural primary", "Maine's only medical school, focused on rural and primary care."],
  // ---------------- Maryland ----------------
  ["jhu", "Johns Hopkins University School of Medicine", "Johns Hopkins", "Baltimore", "MD", "MD", 0, "research leadership publichealth", "A world leader in biomedical research and academic medicine, deeply tied to Baltimore."],
  ["umd", "University of Maryland School of Medicine", "UMSOM", "Baltimore", "MD", "MD", 1, "research underserved community", "The first public medical school in the U.S., serving Baltimore and the state."],
  ["usuhs", "Uniformed Services University F. Edward Hébert School of Medicine", "USUHS", "Bethesda", "MD", "MD", 1, "military leadership global", "The nation's military medical school; students serve as uniformed officers."],
  ["meritus", "Meritus School of Osteopathic Medicine", "Meritus", "Hagerstown", "MD", "DO", 0, "rural community primary", "A new school in western Maryland focused on rural health and the region's physician shortage."],
  // ---------------- Massachusetts ----------------
  ["harvard", "Harvard Medical School", "Harvard", "Boston", "MA", "MD", 0, "research leadership", "Trains leaders in medicine and science, with deep ties to Boston's teaching hospitals and a strong emphasis on research and discovery."],
  ["bu", "Boston University Chobanian & Avedisian School of Medicine", "BU Chobanian & Avedisian", "Boston", "MA", "MD", 0, "underserved equity", "Trains at Boston Medical Center, New England's largest safety-net hospital."],
  ["tufts", "Tufts University School of Medicine", "Tufts", "Boston", "MA", "MD", 0, "publichealth rural", "Known for public health and a Maine Track for rural medicine."],
  ["umass", "UMass Chan Medical School", "UMass Chan", "Worcester", "MA", "MD", 1, "primary community research", "Massachusetts's public school, focused on primary care and service to the state."],
  // ---------------- Michigan ----------------
  ["umich", "University of Michigan Medical School", "Michigan", "Ann Arbor", "MI", "MD", 1, "research leadership", "A leading public research school that emphasizes leadership, discovery and caring for the people of Michigan."],
  ["wayne", "Wayne State University School of Medicine", "Wayne State", "Detroit", "MI", "MD", 1, "underserved equity service", "Deeply rooted in Detroit, with a long commitment to urban health, health equity and service to the city's residents."],
  ["msuchm", "Michigan State University College of Human Medicine", "MSU CHM", "Grand Rapids", "MI", "MD", 1, "community equity rural", "A community-based school with campuses including Flint, focused on underserved and rural care."],
  ["cmu", "Central Michigan University College of Medicine", "CMU", "Mount Pleasant", "MI", "MD", 1, "rural primary community", "Trains physicians for rural and underserved central and northern Michigan."],
  ["oakland", "Oakland University William Beaumont School of Medicine", "OUWB", "Rochester", "MI", "MD", 0, "community service", "Partners with a large health system and emphasizes service learning."],
  ["wmed", "Western Michigan University Homer Stryker M.D. School of Medicine", "WMed", "Kalamazoo", "MI", "MD", 0, "community innovation", "A private, community-supported school in Kalamazoo that partners with local hospitals to train physicians for southwest Michigan."],
  ["msucom", "Michigan State University College of Osteopathic Medicine", "MSUCOM", "East Lansing", "MI", "DO", 1, "primary community", "A large public osteopathic school with sites across Michigan."],
  // ---------------- Minnesota ----------------
  ["mayo", "Mayo Clinic Alix School of Medicine", "Mayo Alix", "Rochester", "MN", "MD", 0, "research team humanism", "Built on Mayo Clinic's principle that 'the needs of the patient come first,' with campuses in MN, AZ and FL."],
  ["umn", "University of Minnesota Medical School", "Minnesota", "Minneapolis", "MN", "MD", 1, "rural native research", "Includes the Duluth campus, known for rural and American Indian health."],
  // ---------------- Mississippi ----------------
  ["ummc", "University of Mississippi Medical Center School of Medicine", "UMMC", "Jackson", "MS", "MD", 1, "rural primary underserved", "Mississippi's only MD school, committed to improving health across a largely rural state."],
  ["wcucom", "William Carey University College of Osteopathic Medicine", "William Carey", "Hattiesburg", "MS", "DO", 0, "faith rural primary global", "A Christian school focused on rural Mississippi and the Gulf South."],
  // ---------------- Missouri ----------------
  ["washu", "Washington University School of Medicine in St. Louis", "WashU", "St. Louis", "MO", "MD", 0, "research", "A leading research school known for training physician-scientists, with a growing commitment to the St. Louis community."],
  ["slu", "Saint Louis University School of Medicine", "SLU", "St. Louis", "MO", "MD", 0, "faith service underserved", "A Jesuit school devoted to service and caring for the underserved."],
  ["mizzou", "University of Missouri School of Medicine", "Mizzou", "Columbia", "MO", "MD", 1, "rural primary community", "Known for its Rural Track Pipeline Program training physicians for rural Missouri."],
  ["umkc", "University of Missouri–Kansas City School of Medicine", "UMKC", "Kansas City", "MO", "MD", 1, "community underserved", "Known for its six-year BA/MD program and urban community service."],
  ["kcom", "A.T. Still University Kirksville College of Osteopathic Medicine", "KCOM", "Kirksville", "MO", "DO", 0, "rural primary", "The founding school of osteopathic medicine, in rural northeast Missouri."],
  ["kcu", "Kansas City University College of Osteopathic Medicine", "KCU", "Kansas City", "MO", "DO", 0, "primary rural community", "Trains osteopathic physicians in Kansas City and Joplin to serve the Midwest."],
  // ---------------- Montana ----------------
  ["rvu-mt", "Rocky Vista University Montana College of Osteopathic Medicine", "Rocky Vista Montana", "Billings", "MT", "DO", 0, "rural native primary", "Montana's first medical school, serving the state's rural and tribal communities."],
  ["tucom-mt", "Touro College of Osteopathic Medicine – Montana", "Touro Montana", "Great Falls", "MT", "DO", 0, "rural primary", "Trains osteopathic physicians for rural Montana and the region."],
  // ---------------- Nebraska ----------------
  ["unmc", "University of Nebraska Medical Center College of Medicine", "UNMC", "Omaha", "NE", "MD", 1, "rural research", "Nebraska's public school, committed to rural health throughout the state."],
  ["creighton", "Creighton University School of Medicine", "Creighton", "Omaha", "NE", "MD", 0, "faith service global", "A Jesuit school known for service and global health work."],
  // ---------------- Nevada ----------------
  ["unr", "University of Nevada, Reno School of Medicine", "UNR Med", "Reno", "NV", "MD", 1, "rural primary community", "Focused on Nevada's rural and frontier communities, where physicians are scarce."],
  ["unlv", "Kirk Kerkorian School of Medicine at UNLV", "UNLV Kerkorian", "Las Vegas", "NV", "MD", 1, "underserved community equity", "Created to address southern Nevada's severe physician shortage and underserved communities."],
  ["roseman", "Roseman University College of Medicine", "Roseman", "Las Vegas", "NV", "MD", 0, "community primary", "A new school focused on community-based care in Las Vegas."],
  ["tucom-nv", "Touro University Nevada College of Osteopathic Medicine", "Touro Nevada", "Henderson", "NV", "DO", 0, "primary underserved", "Trains osteopathic physicians for Nevada's growing, underserved population."],
  // ---------------- New Hampshire ----------------
  ["geisel", "Geisel School of Medicine at Dartmouth", "Dartmouth Geisel", "Hanover", "NH", "MD", 0, "rural research publichealth", "Known for health care delivery science and rural northern New England."],
  // ---------------- New Jersey ----------------
  ["njms", "Rutgers New Jersey Medical School", "Rutgers NJMS", "Newark", "NJ", "MD", 1, "underserved equity research", "Serves Newark's diverse, underserved urban communities."],
  ["rwjms", "Rutgers Robert Wood Johnson Medical School", "Rutgers RWJMS", "New Brunswick", "NJ", "MD", 1, "research community service", "Combines research with community service across central New Jersey."],
  ["cmsru", "Cooper Medical School of Rowan University", "Cooper Rowan", "Camden", "NJ", "MD", 1, "underserved service", "Committed to service learning in Camden, one of the most underserved cities in the U.S."],
  ["hmsom", "Hackensack Meridian School of Medicine", "Hackensack Meridian", "Nutley", "NJ", "MD", 0, "community innovation publichealth", "Emphasizes social determinants of health through its Human Dimension program."],
  ["rowan-do", "Rowan-Virtua School of Osteopathic Medicine", "Rowan-Virtua SOM", "Stratford", "NJ", "DO", 1, "primary community", "New Jersey's public osteopathic school, focused on primary care."],
  // ---------------- New Mexico ----------------
  ["unm", "University of New Mexico School of Medicine", "UNM", "Albuquerque", "NM", "MD", 1, "native rural border equity", "Serves New Mexico's rural, Hispanic and Native American communities."],
  ["burrell", "Burrell College of Osteopathic Medicine", "Burrell", "Las Cruces", "NM", "DO", 0, "border underserved primary", "Serves the U.S.–Mexico border region and diverse underserved populations."],
  // ---------------- New York ----------------
  ["amc", "Albany Medical College", "Albany Med", "Albany", "NY", "MD", 0, "community rural", "Serves upstate New York's Capital Region and its rural surroundings."],
  ["columbia", "Columbia University Vagelos College of Physicians and Surgeons", "Columbia VP&S", "New York", "NY", "MD", 0, "research leadership", "A leading research school in Washington Heights, serving a largely Dominican community."],
  ["cornell", "Weill Cornell Medicine", "Weill Cornell", "New York", "NY", "MD", 0, "research leadership", "A research-intensive Manhattan school that pairs scientific discovery with care for New York City's diverse patients."],
  ["sinai", "Icahn School of Medicine at Mount Sinai", "Icahn Mount Sinai", "New York", "NY", "MD", 0, "research equity innovation", "Combines research and innovation with service to East Harlem."],
  ["nyu", "NYU Grossman School of Medicine", "NYU Grossman", "New York", "NY", "MD", 0, "research leadership", "Tuition-free research school that trains at Bellevue, the oldest public hospital in the U.S."],
  ["nyuli", "NYU Grossman Long Island School of Medicine", "NYU Long Island", "Mineola", "NY", "MD", 0, "primary", "A tuition-free, three-year MD focused on primary care."],
  ["einstein", "Albert Einstein College of Medicine", "Einstein", "Bronx", "NY", "MD", 0, "research underserved equity", "Tuition-free school serving the Bronx, one of the most underserved areas in the state."],
  ["downstate", "SUNY Downstate Health Sciences University College of Medicine", "SUNY Downstate", "Brooklyn", "NY", "MD", 1, "underserved equity", "Serves Brooklyn's diverse, underserved communities."],
  ["upstate", "SUNY Upstate Medical University Norton College of Medicine", "SUNY Upstate", "Syracuse", "NY", "MD", 1, "rural community", "Serves central New York, with a rural medical education program."],
  ["stonybrook", "Stony Brook University Renaissance School of Medicine", "Stony Brook", "Stony Brook", "NY", "MD", 1, "research community", "Long Island's public academic medical center, combining research with care for Suffolk County and the region."],
  ["buffalo", "University at Buffalo Jacobs School of Medicine and Biomedical Sciences", "UB Jacobs", "Buffalo", "NY", "MD", 1, "underserved community", "Serves Buffalo and western New York, including the city's underserved neighborhoods, through its partner hospitals."],
  ["rochester", "University of Rochester School of Medicine and Dentistry", "Rochester", "Rochester", "NY", "MD", 0, "humanism research", "Known for the biopsychosocial model of care, which treats the patient's biology, psychology and social life as one."],
  ["nymc", "New York Medical College School of Medicine", "NYMC", "Valhalla", "NY", "MD", 0, "community service", "Trains physicians in the Hudson Valley and its affiliated hospitals across the New York region."],
  ["cuny", "CUNY School of Medicine", "CUNY", "New York", "NY", "MD", 1, "underserved equity primary", "A seven-year BS/MD program in Harlem training physicians for underserved communities."],
  ["hofstra", "Donald and Barbara Zucker School of Medicine at Hofstra/Northwell", "Zucker Hofstra/Northwell", "Hempstead", "NY", "MD", 0, "innovation team", "Integrates EMT training and early clinical experience in a large health system."],
  ["nyitcom", "NYIT College of Osteopathic Medicine", "NYITCOM", "Old Westbury", "NY", "DO", 0, "primary global", "A large osteopathic school on Long Island with primary care and global health programs."],
  ["tourocom", "Touro College of Osteopathic Medicine – New York", "Touro New York", "New York", "NY", "DO", 0, "underserved primary", "With campuses in Harlem and Middletown, focused on underserved communities."],
  ["dyouville", "D'Youville University College of Osteopathic Medicine", "D'Youville", "Buffalo", "NY", "DO", 0, "underserved primary community", "Western New York's first osteopathic school, focused on underserved communities."],
  // ---------------- North Carolina ----------------
  ["duke", "Duke University School of Medicine", "Duke", "Durham", "NC", "MD", 0, "research leadership", "A research leader whose curriculum sets aside a dedicated year for scholarly research."],
  ["unc", "University of North Carolina School of Medicine", "UNC", "Chapel Hill", "NC", "MD", 1, "primary rural research", "North Carolina's public flagship, focused on primary care and rural health."],
  ["wake", "Wake Forest University School of Medicine", "Wake Forest", "Winston-Salem", "NC", "MD", 0, "research community", "Combines research with service to the Piedmont region of North Carolina and its rural communities."],
  ["ecu", "Brody School of Medicine at East Carolina University", "ECU Brody", "Greenville", "NC", "MD", 1, "rural primary underserved", "Known for producing primary care physicians for rural eastern North Carolina."],
  ["campbell", "Campbell University Jerry M. Wallace School of Osteopathic Medicine", "Campbell", "Buies Creek", "NC", "DO", 0, "faith rural primary", "A Christian school focused on rural and underserved North Carolina."],
  // ---------------- North Dakota ----------------
  ["und", "University of North Dakota School of Medicine & Health Sciences", "UND", "Grand Forks", "ND", "MD", 1, "rural native community", "Known for its Indians Into Medicine program and rural community-based training."],
  // ---------------- Ohio ----------------
  ["case", "Case Western Reserve University School of Medicine", "Case Western", "Cleveland", "OH", "MD", 0, "research publichealth", "Research school known for its Western Reserve2 curriculum built around health."],
  ["cclcm", "Cleveland Clinic Lerner College of Medicine", "Cleveland Clinic Lerner", "Cleveland", "OH", "MD", 0, "research innovation", "A small, tuition-free program training physician-investigators."],
  ["osu", "Ohio State University College of Medicine", "Ohio State", "Columbus", "OH", "MD", 1, "research leadership", "A large public research school serving Ohio, with a focus on leadership and innovation in health care."],
  ["uc", "University of Cincinnati College of Medicine", "Cincinnati", "Cincinnati", "OH", "MD", 1, "research underserved", "Ohio's oldest medical school, serving Cincinnati's urban communities and the surrounding region."],
  ["wright", "Wright State University Boonshoft School of Medicine", "Wright State", "Dayton", "OH", "MD", 1, "primary community military", "Community-based school focused on primary care and ties to Wright-Patterson Air Force Base."],
  ["toledo", "University of Toledo College of Medicine and Life Sciences", "Toledo", "Toledo", "OH", "MD", 1, "community", "Serves northwest Ohio, with training rooted in community hospitals and clinics."],
  ["neomed", "Northeast Ohio Medical University College of Medicine", "NEOMED", "Rootstown", "OH", "MD", 1, "community primary", "A community-based school that trains physicians across northeast Ohio's hospitals and neighborhoods."],
  ["ohiocom", "Ohio University Heritage College of Osteopathic Medicine", "Ohio Heritage", "Athens", "OH", "DO", 1, "appalachia primary rural", "Focused on Appalachian Ohio and primary care, with campuses in Dublin and Cleveland."],
  // ---------------- Oklahoma ----------------
  ["ou", "University of Oklahoma College of Medicine", "OU", "Oklahoma City", "OK", "MD", 1, "native rural community", "Serves Oklahoma's rural and tribal communities, including through its Tulsa School of Community Medicine."],
  ["okstate", "Oklahoma State University College of Osteopathic Medicine", "OSU-COM", "Tulsa", "OK", "DO", 1, "native rural primary", "Includes a campus on the Cherokee Nation, the first tribally affiliated medical school in the U.S."],
  // ---------------- Oregon ----------------
  ["ohsu", "Oregon Health & Science University School of Medicine", "OHSU", "Portland", "OR", "MD", 1, "research rural equity", "Oregon's academic health center, serving the state including rural communities."],
  ["comp-nw", "Western University College of Osteopathic Medicine of the Pacific – Northwest", "COMP-Northwest", "Lebanon", "OR", "DO", 0, "rural primary", "Trains osteopathic physicians for rural Oregon and the Pacific Northwest."],
  // ---------------- Pennsylvania ----------------
  ["penn", "Perelman School of Medicine at the University of Pennsylvania", "Penn Perelman", "Philadelphia", "PA", "MD", 0, "research leadership", "The first medical school in the U.S. and a research leader, with deep ties to West Philadelphia."],
  ["pitt", "University of Pittsburgh School of Medicine", "Pitt", "Pittsburgh", "PA", "MD", 0, "research", "A research leader in western Pennsylvania, known for discovery and its large academic health system."],
  ["jefferson", "Sidney Kimmel Medical College at Thomas Jefferson University", "Jefferson", "Philadelphia", "PA", "MD", 0, "community humanism", "One of the oldest medical schools, emphasizing clinical skills and humanism."],
  ["temple", "Lewis Katz School of Medicine at Temple University", "Temple Katz", "Philadelphia", "PA", "MD", 1, "underserved equity", "Serves North Philadelphia, one of the city's most underserved areas."],
  ["drexel", "Drexel University College of Medicine", "Drexel", "Philadelphia", "PA", "MD", 0, "underserved service", "Trains physicians in Philadelphia's urban communities, with an emphasis on service and clinical skills."],
  ["psu", "Penn State College of Medicine", "Penn State", "Hershey", "PA", "MD", 1, "rural research humanism", "Includes a rural campus and was the first to have a humanities department."],
  ["geisinger", "Geisinger Commonwealth School of Medicine", "Geisinger Commonwealth", "Scranton", "PA", "MD", 0, "community rural", "Community-based school serving northeastern and central Pennsylvania."],
  ["pcom", "Philadelphia College of Osteopathic Medicine", "PCOM", "Philadelphia", "PA", "DO", 0, "primary community", "One of the largest osteopathic schools, training primary care physicians for Pennsylvania and beyond."],
  ["lecom", "Lake Erie College of Osteopathic Medicine", "LECOM", "Erie", "PA", "DO", 0, "primary community", "One of the largest medical colleges in the U.S., with campuses in Erie, Greensburg and Elmira."],
  ["duqcom", "Duquesne University College of Osteopathic Medicine", "Duquesne", "Pittsburgh", "PA", "DO", 0, "faith primary underserved", "A Catholic Spiritan school focused on primary care and underserved communities."],
  // ---------------- Puerto Rico ----------------
  ["upr", "University of Puerto Rico School of Medicine", "UPR", "San Juan", "PR", "MD", 1, "community equity", "Puerto Rico's public medical school, serving the island's communities and training most of its physicians."],
  ["phsu", "Ponce Health Sciences University School of Medicine", "Ponce", "Ponce", "PR", "MD", 0, "community", "Serves southern Puerto Rico, training physicians to care for the island's communities."],
  ["ucc", "Universidad Central del Caribe School of Medicine", "UCC", "Bayamón", "PR", "MD", 0, "community primary", "A community-focused school that trains physicians to serve Puerto Rico's towns and neighborhoods."],
  ["sjb", "San Juan Bautista School of Medicine", "San Juan Bautista", "Caguas", "PR", "MD", 0, "community primary", "A community-focused school in Caguas that trains primary care physicians for Puerto Rico."],
  // ---------------- Rhode Island ----------------
  ["brown", "Warren Alpert Medical School of Brown University", "Brown Alpert", "Providence", "RI", "MD", 0, "research humanism", "Known for its Program in Liberal Medical Education and primary care."],
  // ---------------- South Carolina ----------------
  ["musc", "Medical University of South Carolina College of Medicine", "MUSC", "Charleston", "SC", "MD", 1, "research rural", "South Carolina's research academic medical center, with a growing focus on rural and statewide health."],
  ["usc-col", "University of South Carolina School of Medicine Columbia", "USC Columbia", "Columbia", "SC", "MD", 1, "community primary", "Serves central South Carolina, with an emphasis on primary care and the state's medically underserved communities."],
  ["usc-gvl", "University of South Carolina School of Medicine Greenville", "USC Greenville", "Greenville", "SC", "MD", 1, "community innovation", "Known for certifying students as EMTs in their first year and for training in a large community health system."],
  ["vcom-sc", "Edward Via College of Osteopathic Medicine – Carolinas", "VCOM-Carolinas", "Spartanburg", "SC", "DO", 0, "rural primary global", "Serves the rural and medically underserved Carolinas, with global medical outreach."],
  // ---------------- South Dakota ----------------
  ["usd", "University of South Dakota Sanford School of Medicine", "USD Sanford", "Vermillion", "SD", "MD", 1, "rural native community", "Focused on rural and frontier South Dakota, including tribal communities, with community-based training."],
  // ---------------- Tennessee ----------------
  ["vanderbilt", "Vanderbilt University School of Medicine", "Vanderbilt", "Nashville", "TN", "MD", 0, "research leadership", "A research leader in Nashville, known for discovery, innovation and personalized learning."],
  ["uthsc", "University of Tennessee Health Science Center College of Medicine", "UTHSC", "Memphis", "TN", "MD", 1, "underserved community", "Serves Memphis and all of Tennessee, including large urban and rural underserved populations."],
  ["meharry", "Meharry Medical College School of Medicine", "Meharry", "Nashville", "TN", "MD", 0, "hbcu equity underserved", "A historically Black school with a long record of training physicians who serve underserved communities."],
  ["etsu", "East Tennessee State University Quillen College of Medicine", "ETSU Quillen", "Johnson City", "TN", "MD", 1, "appalachia rural primary", "Known for rural primary care in Appalachian east Tennessee."],
  ["belmont", "Belmont University Thomas F. Frist, Jr. College of Medicine", "Belmont Frist", "Nashville", "TN", "MD", 0, "faith innovation humanism", "A new Christian school in Nashville emphasizing innovation, humanism and whole-person care."],
  ["lmu", "Lincoln Memorial University DeBusk College of Osteopathic Medicine", "LMU-DCOM", "Harrogate", "TN", "DO", 0, "appalachia rural primary", "Serves Appalachia, training osteopathic physicians for the mountain communities of Tennessee, Kentucky and Virginia."],
  // ---------------- Texas ----------------
  ["utsw", "UT Southwestern Medical School", "UT Southwestern", "Dallas", "TX", "MD", 1, "research underserved", "A research leader that trains at Parkland, Dallas County's safety-net hospital."],
  ["bcm", "Baylor College of Medicine", "Baylor College of Medicine", "Houston", "TX", "MD", 0, "research global underserved", "A research leader in the Texas Medical Center whose students care for Houston's diverse and underserved patients."],
  ["mcgovern", "McGovern Medical School at UTHealth Houston", "McGovern", "Houston", "TX", "MD", 1, "community underserved", "Serves Houston's large and diverse population, including through the city's safety-net hospitals."],
  ["utmb", "University of Texas Medical Branch John Sealy School of Medicine", "UTMB", "Galveston", "TX", "MD", 1, "underserved community", "The oldest medical school in Texas, serving the Gulf Coast and caring for many uninsured and underserved Texans."],
  ["uthsa", "UT Health San Antonio Joe R. and Teresa Lozano Long School of Medicine", "UT Health San Antonio (Long)", "San Antonio", "TX", "MD", 1, "border equity", "Serves South Texas, including large Hispanic communities and border regions."],
  ["tamu", "Texas A&M University School of Medicine", "Texas A&M", "Bryan", "TX", "MD", 1, "innovation rural research", "Includes EnMed, an engineering-medicine program in Houston, alongside campuses across Texas."],
  ["ttuhsc", "Texas Tech University Health Sciences Center School of Medicine", "Texas Tech", "Lubbock", "TX", "MD", 1, "rural primary", "Serves the rural, wide-open communities of West Texas, where physicians are scarce."],
  ["ttuhsc-ep", "Texas Tech University Health Sciences Center El Paso Paul L. Foster School of Medicine", "Paul L. Foster", "El Paso", "TX", "MD", 1, "border equity", "Serves the U.S.–Mexico border region, with a focus on Hispanic health and bilingual care."],
  ["utrgv", "University of Texas Rio Grande Valley School of Medicine", "UTRGV", "Edinburg", "TX", "MD", 1, "border underserved primary", "Created to train physicians for the Rio Grande Valley, a largely Hispanic border region with some of the highest uninsured rates in the U.S."],
  ["dell", "Dell Medical School at the University of Texas at Austin", "Dell Med", "Austin", "TX", "MD", 1, "innovation publichealth", "Aims to redesign health care around value, measuring what matters to patients and communities in Austin and Central Texas."],
  ["tcu", "Anne Burnett Marion School of Medicine at TCU", "TCU Burnett", "Fort Worth", "TX", "MD", 0, "humanism", "Aims to train 'empathetic scholars', with a strong emphasis on communication and compassion."],
  ["uh", "University of Houston Tilman J. Fertitta Family College of Medicine", "UH Fertitta", "Houston", "TX", "MD", 1, "underserved primary", "Focused on primary care in Houston's underserved communities."],
  ["uttyler", "University of Texas at Tyler School of Medicine", "UT Tyler", "Tyler", "TX", "MD", 1, "rural primary", "A new school created to train physicians for rural East Texas."],
  ["tcom", "University of North Texas Health Science Center Texas College of Osteopathic Medicine", "TCOM", "Fort Worth", "TX", "DO", 1, "primary rural", "Known for primary care and rural medicine, training osteopathic physicians for Texas."],
  ["shsu", "Sam Houston State University College of Osteopathic Medicine", "SHSU-COM", "Conroe", "TX", "DO", 1, "rural primary", "A public osteopathic school serving rural and underserved Texas."],
  ["uiwsom", "University of the Incarnate Word School of Osteopathic Medicine", "UIWSOM", "San Antonio", "TX", "DO", 0, "faith border underserved", "A Catholic school serving San Antonio and South Texas, with attention to underserved and Hispanic communities."],
  // ---------------- Utah ----------------
  ["utah", "University of Utah Spencer Fox Eccles School of Medicine", "Utah", "Salt Lake City", "UT", "MD", 1, "research rural", "Utah's public medical school, serving the Mountain West, including rural and tribal communities."],
  ["byu", "BYU School of Medicine", "BYU", "Provo", "UT", "MD", 0, "faith service global", "A new Latter-day Saint school, recruiting its first class for 2027."],
  ["noorda", "Noorda College of Osteopathic Medicine", "Noorda", "Provo", "UT", "DO", 0, "primary rural", "Trains osteopathic physicians for Utah and the Intermountain West."],
  ["rvu-ut", "Rocky Vista University College of Osteopathic Medicine – Utah", "Rocky Vista Utah", "Ivins", "UT", "DO", 0, "rural primary", "Serves rural southern Utah and the surrounding region with osteopathic physicians."],
  // ---------------- Vermont ----------------
  ["uvm", "University of Vermont Larner College of Medicine", "UVM Larner", "Burlington", "VT", "MD", 1, "rural primary", "Serves rural Vermont and northern New England, with an emphasis on active learning and primary care."],
  // ---------------- Virginia ----------------
  ["uva", "University of Virginia School of Medicine", "UVA", "Charlottesville", "VA", "MD", 1, "research leadership", "A research leader in Virginia that emphasizes leadership and service to the Commonwealth."],
  ["vcu", "Virginia Commonwealth University School of Medicine", "VCU", "Richmond", "VA", "MD", 1, "underserved", "Serves Richmond's urban communities and trains at a large safety-net academic health system."],
  ["evms", "Eastern Virginia Medical School (Macon & Joan Brock Virginia Health Sciences at Old Dominion University)", "EVMS", "Norfolk", "VA", "MD", 1, "community military", "Community-founded school serving Hampton Roads and its military communities."],
  ["vtc", "Virginia Tech Carilion School of Medicine", "Virginia Tech Carilion", "Roanoke", "VA", "MD", 1, "research team", "A small school known for research, interprofessional teamwork and health systems science."],
  ["vcom", "Edward Via College of Osteopathic Medicine – Virginia", "VCOM-Virginia", "Blacksburg", "VA", "DO", 0, "appalachia rural global", "Serves Appalachia and the rural Southeast, with global medical outreach."],
  ["lucom", "Liberty University College of Osteopathic Medicine", "LUCOM", "Lynchburg", "VA", "DO", 0, "faith rural", "A Christian school training osteopathic physicians for rural Virginia and beyond."],
  // ---------------- Washington ----------------
  ["uw", "University of Washington School of Medicine", "UW", "Seattle", "WA", "MD", 1, "rural primary research", "Serves Washington, Wyoming, Alaska, Montana and Idaho through WWAMI."],
  ["wsu", "Washington State University Elson S. Floyd College of Medicine", "WSU Floyd", "Spokane", "WA", "MD", 1, "rural community", "Created to serve underserved and rural Washington through community-based training across the state."],
  ["pnwu", "Pacific Northwest University of Health Sciences College of Osteopathic Medicine", "PNWU", "Yakima", "WA", "DO", 0, "rural native primary", "Serves the rural Pacific Northwest, including farmworker and tribal communities."],
  // ---------------- West Virginia ----------------
  ["wvu", "West Virginia University School of Medicine", "WVU", "Morgantown", "WV", "MD", 1, "appalachia rural", "Serves West Virginia's rural Appalachian communities from its academic center in Morgantown."],
  ["marshall", "Marshall University Joan C. Edwards School of Medicine", "Marshall", "Huntington", "WV", "MD", 1, "appalachia rural primary", "Serves Appalachia, with a focus on rural primary care and the region's opioid crisis."],
  ["wvsom", "West Virginia School of Osteopathic Medicine", "WVSOM", "Lewisburg", "WV", "DO", 1, "rural primary appalachia", "A public osteopathic school serving rural West Virginia and Appalachia."],
  // ---------------- Wisconsin ----------------
  ["mcw", "Medical College of Wisconsin", "MCW", "Milwaukee", "WI", "MD", 0, "research community", "Serves Milwaukee and has campuses in Green Bay and central Wisconsin."],
  ["uwmadison", "University of Wisconsin School of Medicine and Public Health", "UW–Madison", "Madison", "WI", "MD", 1, "publichealth rural", "Integrates medicine and public health, with programs for rural Wisconsin and Milwaukee's urban communities."],
];

// Turn each row into a named object, e.g. { id, name, ..., public: true, tags: ["rural", "primary"] }.
window.SCHOOLS = ROWS.map(([id, name, short, city, state, type, pub, tags, mission]) => ({
  id, name, short, city, state, type, public: !!pub, tags: tags.split(" ").filter(Boolean), mission,
}));
