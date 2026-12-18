/*
 * School-specific questions
 * =========================
 * Instead of hand-writing questions for 222 schools, this file holds question
 * TEMPLATES and fills them in for whichever school you pick. A school gets:
 *   GENERAL   for every school: why this school, its mission, its state's health
 *   PUBLIC    for public schools only: obligations to the state
 *   OSTEO     for DO schools only: why osteopathic medicine, OMT, whole person
 *   BY_FOCUS  two scenarios for each of the school's focus tags (rural, border...)
 * so each school ends up with roughly 7-16 questions.
 *
 * Placeholders in templates are replaced from contextFor(school):
 *   {school} short name   {full} full name   {city}   {state} state name
 *   {issue0} {issue1}     the state's top two health issues (from schools.js)
 *   {focusList}           the school's focus areas as a readable list
 *   {kw0} {kw1}           keywords for the talking-point checklist
 *
 * Each question has talking points written as "Point text|keyword,keyword".
 * The keywords are lowercase fragments; if any appears in the transcript, the
 * point counts as covered on the review page.
 *
 * Exposes on window: buildSchoolQuestions(school), resolveSchoolQuestion(id)
 * and focusLabel(focus). Also loaded by server.js.
 */
(() => {
  // "Point text|keyword,keyword" -> { t, k }
  const pts = (...items) => items.map((s) => { const [t, k] = s.split("|"); return { t, k: k.split(",").map((x) => x.trim()) }; });

  // ---------- Templates ----------
  // Asked at every school.
  const GENERAL = [
    { id: "why", type: "traditional", focus: "general",
      text: "Why {school}? What specifically draws you to this school over others?",
      points: pts(
        "Connect to the school's mission ({focusList}) with specifics|mission,value,focus,emphasis",
        "Name concrete programs, tracks or curriculum features|program,track,curriculum,clinic,campus",
        "Show you understand the community in {city} and {state}|community,{city},{state},patients",
        "Link to your own experiences and goals|my experience,i have,because i,when i",
        "Say what you will contribute|contribute,bring,give back,involved"),
      followUps: ["If you were accepted to {school} and a higher-ranked school, how would you decide?", "What would you contribute to the {school} community outside the classroom?"] },
    { id: "mission", type: "traditional", focus: "general",
      text: "{school}'s mission emphasizes {focusList}. Tell us about an experience that shows you share these priorities.",
      points: pts(
        "A specific, personal experience (not a list)|when i,i remember,experience,i worked",
        "Clear link to at least one stated priority|mission,priority,value,focus",
        "What you did and what changed because of it|i decided,i started,i organized,result",
        "Reflection on how it shapes the doctor you want to be|learned,taught me,shaped,future"),
      followUps: ["How would you continue that work as a student at {school}?", "Which part of {school}'s mission do you find most challenging, and why?"] },
    { id: "statehealth", type: "mmi", focus: "state",
      text: "What do you know about the health challenges facing communities in {state}, and how would you prepare yourself to serve them as a student at {school}?",
      points: pts(
        "Name specific challenges (e.g. {issue0})|{kw0},{kw1}",
        "Explain root causes and social determinants|social determinant,poverty,access,insurance,transportation,housing",
        "Learn from the community rather than assuming|listen,learn from,community member,partner",
        "A concrete plan: electives, clinics, language, research|elective,clinic,volunteer,spanish,language,research,rotation",
        "Humility about what you don't yet know|humble,humility,don't know,still learning"),
      followUps: ["Which of these challenges would you most want to work on, and why?", "How would you earn the trust of a community in {state} you didn't grow up in?"] },
    { id: "stateproject", type: "mmi", focus: "state",
      text: "Many communities in {state} face {issue0}. As a medical student at {school}, you're asked to design a student-led initiative to address it. Walk us through your plan.",
      points: pts(
        "Start with a needs assessment and data|data,assess,needs,survey,understand",
        "Partner with community organizations and leaders|partner,community,church,school,leader,organization",
        "Address root causes, not only symptoms|root cause,social determinant,access,upstream,prevent",
        "Be realistic about student time and sustainability|sustain,realistic,long-term,funding,hand off",
        "Measure whether it worked|measure,outcome,evaluat,track,metric"),
      followUps: ["What would you do if the community didn't want your program?", "How would you keep the initiative going after your class graduates?"] },
    { id: "statepolicy", type: "mmi", focus: "state",
      text: "A state legislator in {state} asks what the state should do about {issue1}. What would you tell them?",
      points: pts(
        "Show understanding of the problem and who it affects|affect,impact,patients,population,communities",
        "Consider several stakeholders and viewpoints|stakeholder,perspective,on the other hand,however,others",
        "Use evidence and acknowledge trade-offs|evidence,data,cost,trade-off,research",
        "Offer specific, realistic recommendations|recommend,propose,fund,expand,program",
        "Role of physicians as advocates|advoca,physician,doctor,voice"),
      followUps: ["What would critics of your proposal say?", "How would you know if the policy was working?"] },
  ];

  // Public schools only.
  const PUBLIC = [
    { id: "public", type: "traditional", focus: "general",
      text: "{school} is a public school supported by the people of {state}. Do you plan to practice in {state}, and what do you think you owe the state in return?",
      points: pts(
        "Honest answer about where you plan to practice|plan to,practice,stay,return,residency",
        "Ties to {state} or its communities|{state},grew up,family,lived,community",
        "Understanding of public mission and workforce needs|shortage,public,taxpayer,serve,need",
        "Concrete ways to give back|serve,underserved,rural,teach,volunteer"),
      followUps: ["What if your career takes you outside {state}?", "How can students give back to {state} during medical school?"] },
  ];

  // DO (osteopathic) schools only.
  const OSTEO = [
    { id: "whydo", type: "traditional", focus: "osteo",
      text: "Why osteopathic medicine? What drew you to apply to DO programs like {school}?",
      points: pts(
        "Understanding of osteopathic philosophy and the tenets|tenet,philosophy,whole person,holistic,body is a unit",
        "Experience shadowing a DO or seeing OMT|shadow,d.o.,do physician,omt,omm,manipulat",
        "How it fits your view of patient care|patient,prevent,wellness,mind,spirit",
        "Avoid putting MDs down; show informed choice|both,md,respect,choose"),
      followUps: ["What would you say to someone who thinks DOs are 'second choice' doctors?", "How would you use osteopathic principles with a patient who has chronic pain?"] },
    { id: "omt", type: "mmi", focus: "osteo",
      text: "A patient asks you whether a DO is a 'real doctor' and what osteopathic manipulative treatment actually does. How would you respond?",
      points: pts(
        "Stay calm and respectful, not defensive|respect,calm,understand,question",
        "Explain DOs are fully licensed physicians with equivalent rights|fully licensed,licensed,same,prescribe,surgery,residency",
        "Explain OMT simply and honestly, including the evidence|omt,manipulat,hands-on,musculoskeletal,evidence",
        "Respect patient choice; OMT is optional|choice,option,consent,comfortable"),
      followUps: ["What if the patient still seems skeptical after your explanation?", "How would you explain the evidence behind OMT honestly, including its limits?"] },
    { id: "bodyunit", type: "mmi", focus: "osteo",
      text: "Apply the osteopathic principle that the body is a unit of mind, body and spirit to a patient with chronic low back pain who recently lost his job and is showing signs of depression.",
      points: pts(
        "Physical assessment and evidence-based pain treatment|exam,physical therapy,omt,pain,treatment",
        "Screen and address depression and suicide risk|depress,mental health,suicid,screen,counsel",
        "Social factors: job loss, insurance, finances|job,insurance,financ,social work,stress",
        "Self-healing and lifestyle: exercise, sleep, support|exercise,sleep,support,self-heal,lifestyle",
        "Coordinated, team-based follow-up|follow up,follow-up,team,refer,coordinat"),
      followUps: ["What if he only wants pain medication and refuses to talk about his mood?", "Which other members of the care team would you involve?"] },
  ];

  // Two templates per focus tag; a school gets the ones matching its tags.
  const BY_FOCUS = {
    rural: [
      { id: "rural1", type: "mmi", text: "You're the only physician in a small {state} town, two hours from the nearest hospital. A farmer with chest pain refuses transfer because it's harvest season and he can't afford time away. What do you do?",
        points: pts("Assess and stabilize; explain the risk clearly|ecg,ekg,aspirin,stabiliz,risk,heart attack", "Explore his concerns about income and the farm|concern,harvest,income,farm,afford,worried", "Look for alternatives: family, neighbors, telehealth|family,neighbor,telehealth,telemedicine,alternative", "Respect autonomy if he has capacity, while advocating|capacity,autonomy,respect,his decision", "Safety-net plan and documentation|follow up,return,document,safety net,call 911"),
        followUps: ["What if he becomes unstable while still refusing transfer?", "How would you help him with his worry about the harvest?"] },
      { id: "rural2", type: "traditional", text: "{school} trains physicians for rural communities. What draws you to rural practice, and what challenges do you expect?",
        points: pts("A genuine personal connection to rural life|grew up,small town,rural,farm,family", "Realistic challenges: isolation, limited resources, broad scope|isolation,resources,specialist,scope,distance", "Rewards: continuity, community role|continuity,community,know my patients,relationship", "How you'll prepare and stay|telehealth,broad training,commit,stay"),
        followUps: ["What would you do about the professional isolation of rural practice?", "How would you handle treating patients who are also your neighbors?"] },
    ],
    underserved: [
      { id: "under1", type: "mmi", text: "A patient at a safety-net clinic in {city} keeps missing appointments and her diabetes is getting worse. Staff call her 'noncompliant.' How would you approach her care?",
        points: pts("Avoid labels; recognize possible bias|label,bias,assum,noncompliant,judg", "Explore barriers: transport, work, cost, housing, childcare|transport,work,cost,housing,childcare,barrier", "Use social work and community health workers|social work,community health worker,case manag,navigator", "A realistic plan built with her|together,her goals,shared,realistic,simplif", "Fix the system, not only the patient|system,clinic hours,telehealth,policy"),
        followUps: ["What if you discover she's missing appointments because she works two jobs without paid leave?", "How would you address the staff's use of the word 'noncompliant'?"] },
      { id: "under2", type: "mmi", text: "A free clinic run by {school} students has money for only one new program: a mobile health van, a mental health service, or a food pharmacy. How would you decide?",
        points: pts("Use data on community needs|data,needs,assess,survey", "Ask the community and patients|community,patients,ask,input", "Compare impact, cost and feasibility|impact,cost,feasib,reach", "Sustainability|sustain,long-term,funding", "Plan to evaluate|evaluat,measure,outcome"),
        followUps: ["Who would you ask before deciding?", "How would you measure whether the program you picked was worth it?"] },
    ],
    primary: [
      { id: "prim1", type: "traditional", text: "{school} is known for producing primary care physicians. What role does primary care play in the health system, and are you open to a primary care career?",
        points: pts("Primary care's value: prevention, continuity, lower cost|prevent,continuity,cost,coordinat", "Evidence that more primary care improves outcomes|evidence,outcome,mortality,studies", "The workforce shortage|shortage,need,workforce", "Honest, open answer about your career interests|open,interested,consider,honest"),
        followUps: ["What would make you choose primary care over a specialty?", "What do you think is the hardest part of primary care?"] },
      { id: "prim2", type: "mmi", text: "A 55-year-old patient has six chronic conditions, takes 14 medications and has a 15-minute visit with you. How do you prioritize the visit?",
        points: pts("Ask what matters most to the patient today|matters,priority,ask,concern,goal", "Address urgent safety issues first|urgent,safety,danger,red flag", "Review medications for interactions and deprescribing|medication,interaction,deprescrib,polypharmacy", "Use the team and schedule follow-up|team,nurse,pharmacist,follow up,follow-up", "Set realistic goals together|realistic,together,shared"),
        followUps: ["What if the patient's main concern is different from yours?", "How would you make sure the remaining issues get addressed?"] },
    ],
    research: [
      { id: "res1", type: "mmi", text: "You're a research assistant and notice your principal investigator removed data points that weakened the main result before submitting the paper. What do you do?",
        points: pts("Clarify first; there may be a valid reason|clarify,ask,reason,valid,outlier", "Research integrity and its effect on patients|integrity,patients,misconduct,trust,science", "Raise it privately and respectfully|private,respectful,conversation,approach", "Escalate to the research integrity office if needed|escalat,integrity office,irb,report,ombuds", "Protect yourself; document|document,record,protect"),
        followUps: ["What if the investigator says everyone in the field does this?", "What if reporting it could cost you your position and your recommendation letter?"] },
      { id: "res2", type: "traditional", text: "Tell us about your research. What question were you asking, what did you find, and how could it eventually affect patients?",
        points: pts("A clear research question|question,hypothes,aim", "Your specific role|i designed,i ran,my role,i analyzed", "Results, including limits|found,result,limitation", "Link to patient care|patient,clinical,care,treatment"),
        followUps: ["What was the biggest setback in your project, and how did you handle it?", "How would you explain your research to a patient with no science background?"] },
    ],
    border: [
      { id: "border1", type: "mmi", text: "A Spanish-speaking mother in {city} is afraid that seeking care for her child's asthma will lead to immigration enforcement. How would you build trust and provide care?",
        points: pts("Acknowledge her fear with empathy|fear,afraid,understand,empath", "Use a professional interpreter or speak Spanish|interpreter,spanish,language", "Explain privacy and clinic policies honestly|privacy,confidential,policy,honest", "Connect to community resources and affordable care|community health center,fqhc,resource,promotora,social work", "Ensure continuity and an asthma action plan|follow up,action plan,inhaler,continuity"),
        followUps: ["What if she asks you to leave her immigration status out of the medical record?", "What resources in {city} could help her family?"] },
      { id: "border2", type: "mmi", text: "Many patients near the U.S.–Mexico border buy medications in Mexico without prescriptions because they're cheaper. How would you discuss this with a patient who does?",
        points: pts("Ask without judgment|judg,ask,understand,why", "Safety: quality, dosing, interactions|safety,quality,counterfeit,dose,interaction", "Address cost as the root problem|cost,afford,insurance", "Offer alternatives: generics, assistance programs|generic,assistance,discount,340b,sliding", "Agree on a shared plan|together,plan,shared"),
        followUps: ["What if the medication she's buying is unsafe with her other prescriptions?", "How could the health system make her medications more affordable?"] },
    ],
    native: [
      { id: "native1", type: "mmi", text: "An elder from a local tribal nation wants to see a traditional healer alongside your treatment for her diabetes. How do you respond?",
        points: pts("Respect her beliefs and traditional healing|respect,tradition,healer,belief,culture", "Ask and learn rather than assume|ask,learn,curious,understand", "Check for safety and interactions|safety,interaction,herb", "Collaborate and integrate both|together,collaborat,integrat,both", "Awareness of historical mistrust|history,mistrust,trust,trauma"),
        followUps: ["What if the healer recommends stopping her insulin?", "How would you learn more about the healing practices of her community?"] },
      { id: "native2", type: "traditional", text: "What barriers to health care do Native American communities in {state} face, and how would you work respectfully with tribal nations?",
        points: pts("History and present-day barriers|history,ihs,indian health service,underfund,trauma,distance", "Tribal sovereignty|sovereign,tribal government,self-determination", "Community-led partnership|community-led,partner,listen,elders", "Cultural humility|humility,respect,learn"),
        followUps: ["How would you build trust as someone from outside the community?", "What does tribal sovereignty mean for health care?"] },
    ],
    military: [
      { id: "mil1", type: "mmi", text: "As a military physician, your commander asks if an injured soldier can return to duty before a critical mission. The soldier begs you not to mention his ongoing PTSD symptoms. What do you do?",
        points: pts("Recognize dual loyalty to the patient and the mission|dual,loyalty,commander,mission", "Safety of the soldier and the unit|safety,unit,risk,harm", "Know the limits of military confidentiality|confidential,limit,regulation,policy", "Support and treatment for PTSD|ptsd,treatment,support,mental health,stigma", "An honest fitness-for-duty assessment|honest,assess,fit,duty"),
        followUps: ["What if your commander orders you to clear him?", "How do you balance duty to the patient with duty to the mission?"] },
      { id: "mil2", type: "traditional", text: "Why do you want to be a physician in the military, and how will you handle deployments, frequent moves and a chain of command?",
        points: pts("Genuine motivation to serve|serve,service,country,military family", "Realistic understanding of military life|deploy,move,chain of command,commitment", "Support systems and resilience|family,support,resilien", "Leadership and teamwork|lead,team"),
        followUps: ["How have you prepared yourself for military life?", "What if you're assigned a specialty you didn't want?"] },
    ],
    faith: [
      { id: "faith1", type: "traditional", text: "{school} is rooted in a faith tradition that shapes its mission of service. How would you contribute to that mission, whatever your own beliefs?",
        points: pts("Understanding of the school's tradition and values|tradition,value,mission,jesuit,catholic,christian,adventist", "Service and care for the whole person|service,whole person,compassion", "Respect for patients and classmates of all beliefs|respect,all beliefs,diverse,inclusive", "A concrete example of service|for example,when i,volunteer"),
        followUps: ["How would you handle a situation where the school's values conflict with your own?", "How do you see the connection between faith and healing?"] },
      { id: "faith2", type: "mmi", text: "Before surgery, a frightened patient asks you to pray with her. You don't share her faith. What do you do?",
        points: pts("Focus on the patient's comfort|comfort,fear,support,patient", "Respect her beliefs|respect,belief,faith", "Know your own boundaries honestly|boundar,comfortable,honest", "Offer the chaplain|chaplain,spiritual care", "A compassionate middle path (sitting with her, a moment of silence)|silence,sit with,hold her hand,present"),
        followUps: ["What if she asks you to lead the prayer?", "How would you respond if a patient's beliefs led them to refuse treatment?"] },
    ],
    hbcu: [
      { id: "hbcu1", type: "traditional", text: "{school} has a long history of training Black physicians and serving communities facing health inequities. Why does that mission matter to you, and how would you contribute?",
        points: pts("Knowledge of the school's history and impact|history,legacy,hbcu,graduat", "Why physician diversity matters for patients|diversity,trust,representation,outcome,concordan", "Personal connection or experience|my experience,i saw,community,family", "Specific contributions|contribute,mentor,serve,clinic"),
        followUps: ["How would you support classmates from backgrounds underrepresented in medicine?", "What role does representation play in patient trust?"] },
      { id: "hbcu2", type: "mmi", text: "Black women in the U.S. die from pregnancy-related causes at about three times the rate of white women. What drives this, and what would you do as a physician?",
        points: pts("Acknowledge the data|three times,rate,data,maternal mortality", "Causes: structural racism, bias, access, chronic disease|racism,bias,access,insurance,hypertension,chronic", "Listen to and believe patients|listen,believe,dismiss", "Solutions: doulas, postpartum Medicaid, bias training|doula,postpartum,medicaid,training,protocol", "Advocacy|advoca,policy"),
        followUps: ["What would you say to a colleague who blames this on patients' choices?", "What can hospitals change, beyond individual physicians?"] },
    ],
    global: [
      { id: "glob1", type: "mmi", text: "On a one-week medical service trip abroad, a local doctor asks you, a medical student, to perform a procedure you've never done because they're short-staffed. What do you do?",
        points: pts("Stay within your training|scope,trained,competen,never done", "Patient safety and equal ethical standards abroad|safety,harm,same standard,ethic", "Offer alternatives: assist or observe|assist,observe,help,alternative", "Respect for the local team|respect,local", "Sustainable global health vs voluntourism|sustainab,voluntour,long-term,capacity"),
        followUps: ["What if refusing offends the local doctor and harms the partnership?", "How would you prepare for a trip like this so this doesn't happen?"] },
      { id: "glob2", type: "traditional", text: "What makes a global health project ethical and sustainable rather than harmful?",
        points: pts("Led by local partners and needs|local,partner,community-led,needs", "Build local capacity|capacity,train,local staff", "Sustainability and follow-up|sustain,long-term,follow", "Avoid harm and voluntourism|harm,voluntour,ego", "Evaluate outcomes|evaluat,measure,outcome"),
        followUps: ["Have you seen a project that did more harm than good?", "How would you involve the local community in planning?"] },
    ],
    innovation: [
      { id: "innov1", type: "mmi", text: "{school} wants you to pilot an AI tool that predicts which patients will miss appointments so staff can double-book them. What concerns would you raise?",
        points: pts("Bias against certain groups|bias,race,income,group,unfair", "Equity: those patients may get worse access|equity,access,worse,penaliz", "Privacy and transparency|privacy,data,transparen,consent", "Alternative: use predictions to help patients attend|reminder,transport,help,support,barrier", "Test and monitor outcomes|monitor,evaluat,pilot,audit"),
        followUps: ["What if the tool is less accurate for some groups of patients?", "Is there a better way to use this kind of prediction?"] },
      { id: "innov2", type: "traditional", text: "Describe a problem in health care you'd like to solve with technology or system redesign. How would you know your solution worked?",
        points: pts("A specific, well-defined problem|problem,issue,specific", "Who it affects and why it matters|patients,affect,matter", "A creative but realistic solution|solution,design,technology,redesign", "Metrics for success|measure,metric,outcome,evaluat", "Unintended consequences|unintended,risk,equity"),
        followUps: ["Who might be harmed by your solution?", "How would you convince skeptical clinicians to adopt it?"] },
    ],
    community: [
      { id: "comm1", type: "traditional", text: "{school} trains students in community hospitals and regional campuses rather than one big academic center. What appeals to you, and what might be hard?",
        points: pts("Understanding of the model|community,regional,campus,distributed", "Benefits: hands-on learning, continuity, real-world care|hands-on,continuity,real world,mentor", "Challenges: less peer contact, fewer subspecialties|challenge,isolat,subspecial,peer", "How you'd thrive|adapt,independent,proactive"),
        followUps: ["How would you make sure you get enough teaching at a smaller site?", "What would you contribute to a community hospital team as a student?"] },
      { id: "comm2", type: "mmi", text: "A community leader in {city} tells you residents distrust the local hospital after years of feeling ignored. As a medical student, how would you begin rebuilding trust?",
        points: pts("Listen first|listen,hear,understand", "Acknowledge past harms honestly|acknowledg,past,harm,honest", "Show up consistently in the community|show up,consistent,events,presence", "Partner on community-chosen priorities|partner,priority,community-led", "Follow through|follow through,commit,accountab"),
        followUps: ["What if the community leader doesn't want to work with you?", "How would you measure whether trust is improving?"] },
    ],
    appalachia: [
      { id: "app1", type: "mmi", text: "A patient in your Appalachian clinic who has taken opioids for years after a mining injury asks for an early refill. His drug screen shows fentanyl. How do you handle the visit?",
        points: pts("Stay nonjudgmental; addiction is a disease|judg,disease,stigma,compassion", "Overdose safety: naloxone, fentanyl risk|naloxone,narcan,overdose,fentanyl", "Offer treatment: buprenorphine/MOUD|buprenorphine,suboxone,methadone,moud,treatment", "Honest conversation about safe prescribing|honest,safe,refill", "Follow-up and support|follow up,follow-up,support,counsel"),
        followUps: ["How would you keep him engaged in care rather than discharging him?", "What resources would you connect him with?"] },
      { id: "app2", type: "traditional", text: "What do you understand about Appalachian culture and health, and how would you avoid stereotypes when caring for patients there?",
        points: pts("Strengths of the culture: family, faith, self-reliance|family,faith,self-relian,community,strength", "Health challenges: overdoses, black lung, access|overdose,opioid,black lung,access,cancer", "Avoid stereotypes|stereotype,assum,respect", "Earn trust over time|trust,time,relationship"),
        followUps: ["What stereotype about Appalachia do you think is most harmful?", "How would you earn the trust of a community that's wary of outsiders?"] },
    ],
    equity: [
      { id: "eq1", type: "mmi", text: "Data at your hospital show Black and Hispanic patients receive less pain medication than white patients for the same injuries. You're on the committee asked to respond. What would you recommend?",
        points: pts("Take the data seriously; investigate causes|data,investigat,cause", "Implicit bias and false beliefs|implicit bias,bias,belief", "System fixes: standardized protocols|protocol,standard,guideline", "Training and accountability|training,accountab,audit", "Involve patients and measure progress|patient,measure,track"),
        followUps: ["How would you respond to a colleague who says the data must be wrong?", "How would you know if your changes worked?"] },
      { id: "eq2", type: "traditional", text: "How have your experiences prepared you to care for patients whose backgrounds are very different from yours?",
        points: pts("A specific experience|when i,experience,worked with", "Recognizing your own assumptions|assum,bias,realized", "Learning their perspective|listen,perspective,learn", "Applying it to patient care|patient,care,trust"),
        followUps: ["Tell me about a time you got it wrong with someone from a different background.", "How do you recognize your own biases?"] },
    ],
    island: [
      { id: "isl1", type: "mmi", text: "A Native Hawaiian patient on a neighbor island needs specialist care only available in Honolulu, but going means missing work and leaving family. How would you help?",
        points: pts("Understand what matters to him and his 'ohana|family,ohana,matters,concern", "Telehealth and visiting specialists|telehealth,telemedicine,visiting", "Travel and financial support|travel,cost,assistance,insurance", "Cultural values in decisions|culture,value,respect", "Coordinate care locally|coordinat,local,follow up"),
        followUps: ["What if he decides not to go to Honolulu?", "How could telemedicine help patients on neighbor islands?"] },
      { id: "isl2", type: "traditional", text: "What do you know about health disparities among Native Hawaiians and Pacific Islanders, and how does culture shape health in Hawai'i?",
        points: pts("Specific disparities|diabetes,heart,obesity,life expectancy,disparit", "Historical and social causes|history,colonial,land,poverty,cost", "Cultural strengths|ohana,family,aina,culture,tradition", "Respectful, community-based approach|community,respect,partner"),
        followUps: ["How would you learn about Hawaiian cultural practices respectfully?", "What role could traditional practices play in care?"] },
    ],
    publichealth: [
      { id: "ph1", type: "mmi", text: "A measles outbreak starts in a {state} community with low vaccination rates. As a physician on the county health board, what would you recommend?",
        points: pts("Containment: tracing, isolation|trac,isolat,quarantin,contain", "Vaccination outreach through trusted leaders|vaccin,trusted,leader,outreach", "Clear, respectful communication|communicat,respect,listen", "Equitable access|access,free,clinic,equit", "Balancing liberty and protection|liberty,autonomy,protect,mandate"),
        followUps: ["What if parents in the community say vaccine mandates violate their rights?", "How would you reach families who distrust public health officials?"] },
      { id: "ph2", type: "traditional", text: "Should physicians advocate for health policy? Give an example of a policy issue you care about.",
        points: pts("Position on physician advocacy|advoca,should,role", "A specific policy issue|policy,law,medicaid,tobacco,gun", "Evidence and impact on patients|evidence,patients,impact", "Respect for differing views|respect,views,perspective"),
        followUps: ["What if your patients disagree with your position?", "Where is the line between advocacy and politics?"] },
    ],
    humanism: [
      { id: "hum1", type: "mmi", text: "A dying patient tells you he is more afraid of being alone than of dying. Your shift is ending and you're behind on notes. What do you do?",
        points: pts("Recognize the patient's emotional need|alone,afraid,fear,need", "Spend a few minutes being present|sit with,present,listen,minutes", "Involve chaplain, palliative care, family|chaplain,palliative,family,volunteer", "Hand off his needs to the next team|hand off,sign out,next shift,team", "Balance duties without abandoning him|balance,notes,priorit"),
        followUps: ["What if your resident tells you to leave and finish your notes?", "How do you balance compassion with the realities of a busy hospital?"] },
      { id: "hum2", type: "traditional", text: "How do you take care of your own well-being, and why does physician well-being matter for patients?",
        points: pts("Specific habits|exercise,sleep,friends,family,hobby", "Example under pressure|when i,during,stress", "Link to patient safety|patient,safety,error,empathy", "Seeking help|help,counsel,mentor"),
        followUps: ["What would you do if you noticed a classmate burning out?", "What signs of burnout would you watch for in yourself?"] },
    ],
    service: [
      { id: "serv1", type: "traditional", text: "Tell us about the service experience that has meant the most to you. What did you learn from the people you served?",
        points: pts("Specific setting and people|volunteer,clinic,shelter,served,people", "Your role and commitment over time|my role,years,weekly,commit", "What you learned from them|learned,taught me,they", "How it shaped you|shaped,changed,now i"),
        followUps: ["How did that experience change your understanding of the community?", "How will you continue that kind of service in medical school?"] },
      { id: "serv2", type: "mmi", text: "You run a student volunteer clinic. A volunteer posts photos of patients on social media to raise awareness for the clinic. What do you do?",
        points: pts("Patient privacy and consent|privacy,consent,hipaa,confidential", "Remove the posts quickly|remove,delete,take down", "Talk privately with the volunteer|talk,private,educat", "Notify supervisors and patients as appropriate|supervisor,faculty,notify", "Create a clear policy|policy,training"),
        followUps: ["What if the photos are already going viral and bringing in donations?", "How would you prevent this from happening again?"] },
    ],
    leadership: [
      { id: "lead1", type: "mmi", text: "You're leading a group of first-year students. Two members are in a conflict that's affecting everyone's work. How do you handle it?",
        points: pts("Talk with each person privately|private,each,separately", "Understand both sides|understand,both,perspective", "Focus on shared goals|goal,shared,team", "Agree on clear roles and expectations|roles,expectation,plan", "Follow up; escalate if needed|follow up,escalat,advisor"),
        followUps: ["What if one member refuses to compromise?", "When would you involve a faculty member?"] },
      { id: "lead2", type: "traditional", text: "Describe a time you led a change that others resisted. What did you learn about leadership?",
        points: pts("Context and the change|change,proposed,situation", "Understanding the resistance|resist,concern,understand", "How you built buy-in|buy-in,listen,compromise,persuad", "Outcome and lesson|result,learned,lesson"),
        followUps: ["What would you do differently next time?", "How did you handle the people who disagreed with you?"] },
    ],
    team: [
      { id: "team1", type: "mmi", text: "On rounds, a nurse and a respiratory therapist disagree about a patient's care in front of the family. You're the medical student. What do you do?",
        points: pts("Patient and family come first|patient,family,safety", "Suggest moving the discussion away from the family|step outside,privately,away from", "Respect both professionals' expertise|respect,expertise,both", "Involve the senior physician|resident,attending,senior", "Support clear communication with the family afterward|explain,family,communicat"),
        followUps: ["What if the family turns to you and asks who is right?", "Would you raise it with your attending, and how?"] },
      { id: "team2", type: "traditional", text: "Why does interprofessional teamwork matter, and what have you learned from working with other health professionals?",
        points: pts("Benefits for patient safety and outcomes|safety,outcome,error", "A specific experience|when i,worked with,nurse,pharmacist", "What you learned from another profession|learned,taught me", "Respect and communication|respect,communicat"),
        followUps: ["Tell me about a time a team you were on didn't work well.", "What can physicians learn from other health professionals?"] },
    ],
  };

  // ---------- Filling in templates ----------
  // Replace each {name} with ctx[name]; also tidy ".." left when a value ends in "." (e.g. "U.S.").
  const fillStr = (str, ctx) => str.replace(/\{(\w+)\}/g, (m, k) => (ctx[k] ?? m)).replace(/\.\./g, ".");
  // Pull a few distinctive words out of a health-issue sentence to use as
  // checklist keywords, skipping common words that would match anything.
  const STOP = new Set(["health", "highest", "lowest", "rates", "communities", "population", "access", "states", "nation", "among", "through", "across", "outside", "partnership", "especially", "affecting", "related"]);
  const keywordsFor = (issue) => (issue || "").toLowerCase().replace(/[^a-z\s-]/g, " ").split(/\s+/).filter((w) => w.length > 5 && !STOP.has(w)).slice(0, 3);
  // Focus labels are lowercased inside sentences, except proper nouns.
  const PROPER = [["hispanic", "Hispanic"], ["native american", "Native American"], ["appalachian", "Appalachian"], ["native hawaiian", "Native Hawaiian"], ["pacific", "Pacific"], ["hbcu", "HBCU"]];
  const sentenceCase = (label) => PROPER.reduce((acc, [a, b]) => acc.replace(a, b), label.toLowerCase());

  // Work out every placeholder value for one school.
  function contextFor(school) {
    const st = window.STATES[school.state] || { n: school.state, issues: [] };
    const labels = school.tags.map((t) => window.FOCUS[t] && sentenceCase(window.FOCUS[t].label)).filter(Boolean);
    const focusList = labels.length > 1 ? labels.slice(0, -1).join(", ") + " and " + labels[labels.length - 1] : labels[0] || "service";
    const [issue0 = "limited access to care", issue1 = "physician shortages"] = st.issues;
    const kws = [...keywordsFor(issue0), ...keywordsFor(issue1)];
    return { school: school.short, full: school.name, city: school.city, state: st.n, issue0, issue1, focusList, kw0: kws.join(","), kw1: st.n.toLowerCase() };
  }

  // Turn one template into a finished question. The id "s:<school>:<template>"
  // lets any page (or the server) rebuild the same question from its id alone.
  function build(tpl, school, ctx, focus) {
    return {
      id: `s:${school.id}:${tpl.id}`,
      category: "school",
      type: tpl.type,
      school: school.id,
      focus: tpl.focus || focus,
      text: fillStr(tpl.text, ctx),
      points: tpl.points.map((p) => ({ t: fillStr(p.t, ctx), k: p.k.map((k) => fillStr(k, ctx).toLowerCase()).flatMap((k) => k.split(",")).filter(Boolean) })),
      followUps: (tpl.followUps || []).map((f) => fillStr(f, ctx)),
    };
  }

  // ---------- Public functions ----------
  // All questions for a school, in order: general, public, osteopathic, focus.
  window.buildSchoolQuestions = function (school) {
    if (!school) return [];
    const ctx = contextFor(school);
    const out = GENERAL.map((t) => build(t, school, ctx));
    if (school.public) out.push(...PUBLIC.map((t) => build(t, school, ctx)));
    if (school.type === "DO") out.push(...OSTEO.map((t) => build(t, school, ctx)));
    for (const tag of school.tags) for (const t of BY_FOCUS[tag] || []) out.push(build(t, school, ctx, tag));
    return out;
  };

  // Rebuild a single question from its "s:<school>:<template>" id.
  window.resolveSchoolQuestion = function (id) {
    const m = /^s:([^:]+):(.+)$/.exec(id || "");
    if (!m) return null;
    const school = window.SCHOOLS.find((s) => s.id === m[1]);
    return window.buildSchoolQuestions(school).find((q) => q.id === id) || null;
  };

  // Human-readable name for a question's focus, shown as a badge.
  window.focusLabel = (f) => (f === "general" ? "Why this school" : f === "state" ? "State & community" : f === "osteo" ? "Osteopathic" : window.FOCUS[f]?.label || f);
})();
