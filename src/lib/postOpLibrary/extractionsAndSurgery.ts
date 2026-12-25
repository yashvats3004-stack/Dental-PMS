import type { PostOpTemplateDefinition } from './types';

export const EXTRACTIONS_AND_SURGERY_TEMPLATES: PostOpTemplateDefinition[] = [
  {
    category: 'Tooth Extraction',
    displayName: 'Tooth Extraction (Simple / Routine)',
    libraryGroup: 'Extractions & Implants',
    clinicalNote:
      'Simple intra-alveolar extraction under local anesthesia. Add the optional Surgical / Wisdom Tooth section only when flap, bone removal, or sectioning was performed.',
    isSurgical: true,
    instructions: [
      {
        key: 'ext-gauze',
        heading: 'Gauze Pressure',
        text: 'Bite firmly on the gauze for 30–45 minutes. If bright-red bleeding continues, use fresh damp sterile gauze for 30 minutes.',
      },
      {
        key: 'ext-clot',
        heading: 'Protect the Clot',
        text: 'Do not poke or disturb the socket with your tongue, fingers, or toothbrush. The blood clot protects healing bone.',
      },
      {
        key: 'ext-no-rinse',
        heading: 'No Spitting or Rinsing (24 Hours)',
        text: 'Do not spit forcefully or rinse your mouth for the first 24 hours. Swallow saliva gently or blot softly with a tissue.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'ext-straw',
        heading: 'No Straws',
        text: 'Avoid drinking straws for 48–72 hours. Suction can dislodge the clot and cause dry socket.',
        dedupeTag: 'no_straw_24h',
      },
      {
        key: 'ext-smoking',
        heading: 'No Smoking or Tobacco',
        text: 'Avoid smoking, vaping, and tobacco for at least 72 hours (ideally 5–7 days) to prevent dry socket and slow healing.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'ext-diet',
        heading: 'Soft, Cool Diet',
        text: 'Wait until numbness fades before eating. Choose soft, cool/lukewarm foods (curd, khichdi, dal, soft rice) for 24–48 hours; avoid hot, spicy, crunchy, or seedy foods.',
      },
      {
        key: 'ext-chewing',
        heading: 'Chew on Opposite Side',
        text: 'Chew on the opposite side until the socket feels comfortable and healed.',
      },
      {
        key: 'ext-hygiene',
        heading: 'Gentle Brushing',
        text: 'Skip brushing directly over the socket today. From tomorrow, brush other teeth gently with a soft toothbrush.',
      },
      {
        key: 'ext-saline',
        heading: 'Warm Salt-Water Rinse (After 24 Hours)',
        text: 'After 24 hours, gently tilt lukewarm salt water (½ tsp salt in a glass) around your mouth 2–3 times daily after meals and let it drain out.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'ext-swelling',
        heading: 'Cold Compress for Swelling',
        text: 'Apply a cloth-wrapped ice pack on the outside cheek (15 min on, 15 min off) for the first 6–8 hours. Never put ice directly on skin.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'ext-pain',
        heading: 'Medicines',
        text: 'Take only prescribed medicines as directed. Do not stop regular blood thinners or daily medicines without doctor advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'ext-activity',
        heading: 'Rest',
        text: 'Rest today and keep your head slightly elevated tonight. Avoid heavy exercise or bending for 24–48 hours.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'ext-dry-socket',
        heading: 'Watch for Dry Socket',
        text: 'Call us if throbbing pain worsens after 2–5 days, spreads to the ear, or comes with bad taste/breath.',
      },
      {
        key: 'ext-sutures',
        heading: 'Stitches (If Placed)',
        text: 'Leave stitches alone. Attend your follow-up visit to check healing or remove non-dissolvable stitches.',
      },
      {
        key: 'ext-alcohol',
        heading: 'No Alcohol or Fizzy Drinks',
        text: 'Avoid alcohol for 48–72 hours (longer if on antibiotics) and skip carbonated drinks for 48 hours.',
      },
      {
        key: 'ext-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, fever, pus, worsening pain, or swelling growing after day 3. Seek emergency care for trouble breathing, swallowing, or rapid neck/face swelling.',
        dedupeTag: 'emergency_warning',
      },
    ],
    addOns: [
      {
        key: 'surgical_wisdom_ext',
        label: 'Surgical / Wisdom Tooth Extraction',
        clinicalSummary:
          'Additional flap, bone removal, tooth sectioning, trismus, and neurosensory precautions.',
        instructions: [
          {
            key: 'surg-add-swelling',
            heading: 'Swelling & Jaw Stiffness',
            text: 'Moderate swelling and mild stiffness when opening wide are normal for 3–5 days. Use cold packs on day 1; gentle warmth may help after 48 hours if advised.',
          },
          {
            key: 'surg-add-mouth-open',
            heading: 'Gentle Jaw Movement',
            text: 'Do not force your jaw wide open. Take small spoonfuls of soft food while tightness settles.',
          },
          {
            key: 'surg-add-extended-diet',
            heading: 'Soft Diet (4–7 Days)',
            text: 'Stay on soft foods longer and gradually return to normal textures as comfort allows.',
          },
          {
            key: 'surg-add-cleaning-socket',
            heading: 'Keep Back Socket Clean',
            text: 'Rinse gently with lukewarm salt water after every meal starting after 24 hours. Use a syringe only if instructed.',
          },
          {
            key: 'surg-add-bruising',
            heading: 'Mild Bruising',
            text: 'Faint cheek or jaw bruising can appear on days 2–4 and fades over 1–2 weeks.',
          },
          {
            key: 'surg-add-sinus',
            heading: 'Upper Tooth Sinus Care (If Advised)',
            text: 'Do not blow your nose hard. Sneeze with your mouth open and avoid straws or wind instruments.',
          },
          {
            key: 'surg-add-nerve',
            heading: 'Monitor Sensation',
            text: 'Inform us promptly if lip, chin, or tongue numbness persists after local anesthesia wears off.',
          },
          {
            key: 'surg-add-review',
            heading: 'Follow-Up Visit',
            text: 'Attend your scheduled review for wound check and suture removal if needed.',
          },
        ],
      },
    ],
  },
  {
    category: 'Dental Implant Placement',
    displayName: 'Dental Implant Surgery',
    libraryGroup: 'Extractions & Implants',
    clinicalNote:
      'Standard endosseous dental implant placement. Enable optional add-ons ONLY when performed.',
    isSurgical: true,
    instructions: [
      {
        key: 'imp-rest',
        heading: 'Rest & Head Elevation',
        text: 'Rest today and sleep with your head slightly elevated tonight to minimize oozing and swelling.',
      },
      {
        key: 'imp-gauze',
        heading: 'Gauze Pressure',
        text: 'Hold gentle steady pressure on gauze for 30–45 minutes if placed. Pink saliva is normal on day 1; call if bright-red bleeding continues.',
      },
      {
        key: 'imp-protect',
        heading: 'Protect the Implant Site',
        text: 'Do not touch or press the implant area, stitches, or silver healing cap with your tongue, fingers, or toothpicks.',
      },
      {
        key: 'imp-swelling',
        heading: 'Cold Compress',
        text: 'Swelling often peaks on days 2–3. Apply a cloth-wrapped ice pack on the outside cheek (15 min on, 15 min off) for the first 6–8 hours.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'imp-bruising',
        heading: 'Possible Bruising',
        text: 'Mild cheek or jaw bruising and slight stiffness can occur and fade within 1–2 weeks.',
      },
      {
        key: 'imp-diet',
        heading: 'Soft Diet (3–7 Days)',
        text: 'Wait until numbness fades before eating. Eat soft, cool/lukewarm foods (curd, khichdi, dal, soft eggs, mashed veggies); avoid hot, spicy, crunchy, or seedy foods.',
      },
      {
        key: 'imp-no-chew',
        heading: 'Chew on Opposite Side',
        text: 'Do not chew directly over the new implant until your dentist confirms it is safe.',
      },
      {
        key: 'imp-no-pressure',
        heading: 'Zero Pressure on Implant',
        text: 'Avoid biting hard items or pushing the healing cap. Quiet healing lets the bone bond firmly to the implant.',
      },
      {
        key: 'imp-hygiene',
        heading: 'Gentle Oral Hygiene',
        text: 'Brush remaining teeth gently with a soft brush from tomorrow. Avoid scrubbing over stitches or the healing cap.',
      },
      {
        key: 'imp-mouthwash',
        heading: 'Prescribed Mouthwash',
        text: 'Use prescribed mouthwash (e.g., chlorhexidine) gently only as directed—no forceful gargling. Skip alcohol-based OTC rinses.',
      },
      {
        key: 'imp-no-rinse',
        heading: 'No Spitting, Rinsing, or Straws (24 Hours)',
        text: 'Avoid spitting forcefully, vigorous rinsing, and straws for the first 24 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'imp-smoking',
        heading: 'No Smoking or Tobacco',
        text: 'Avoid smoking, vaping, and tobacco for at least 2 weeks. Nicotine sharply raises the risk of implant failure.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'imp-meds',
        heading: 'Medicines',
        text: 'Take prescribed medicines on schedule and finish any antibiotic course if prescribed. Never stop blood thinners without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'imp-activity',
        heading: 'Avoid Heavy Activity',
        text: 'Skip heavy workouts, running, lifting, and swimming for 48–72 hours (longer if bone graft or sinus lift was done).',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'imp-sutures',
        heading: 'Stitches & Dressing',
        text: 'Do not pull your lip back to look at stitches. Leave them undisturbed until they dissolve or are removed.',
      },
      {
        key: 'imp-temp-prosthesis',
        heading: 'Removable Appliance Care',
        text: 'Wear a flipper or temporary denture over the site only if advised, and stop if it presses or causes sore spots.',
      },
      {
        key: 'imp-followup',
        heading: 'Follow-Up Visits',
        text: 'Attend all review appointments so we can track healing and plan your final crown.',
      },
      {
        key: 'imp-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, worsening pain, fever, pus, swelling after day 3, loose healing cap, or lasting numbness. Seek emergency care for trouble breathing or swallowing.',
        dedupeTag: 'emergency_warning',
      },
    ],
    addOns: [
      {
        key: 'bone_graft',
        label: 'Bone Grafting',
        clinicalSummary: 'Particulate/block bone graft and barrier membrane protection.',
        instructions: [
          {
            key: 'bg-granules',
            heading: 'Tiny Surface Granules',
            text: 'A few tiny sand-like particles in saliva can be normal for a few days. Do not rub or press the graft; call if a large amount comes out.',
          },
          {
            key: 'bg-membrane',
            heading: 'Protect Graft & Membrane',
            text: 'Do not pull your lip out to check stitches. Avoid straws, spitting, and chewing over the grafted area.',
          },
        ],
      },
      {
        key: 'sinus_lift',
        label: 'Sinus Lift Procedure',
        clinicalSummary: 'Strict sinus pressure precautions after sinus floor elevation.',
        instructions: [
          {
            key: 'sl-pressure',
            heading: 'Sinus Pressure Precautions',
            text: 'Do NOT blow your nose for 2–4 weeks (or as advised). Sneeze with your mouth open, and avoid straws, spitting, and heavy lifting.',
          },
          {
            key: 'sl-bleed-congestion',
            heading: 'Nasal Drainage Care',
            text: 'Mild stuffiness or slight pink drainage can happen—blot gently. Call urgently for heavy nosebleeds or fluid coming out of your nose when drinking.',
          },
        ],
      },
      {
        key: 'multiple_implants',
        label: 'Multiple Implant Placement',
        clinicalSummary: 'Broader soft-diet and recovery comfort for multi-implant surgery.',
        instructions: [
          {
            key: 'mi-swelling',
            heading: 'Extra Rest & Comfort',
            text: 'Expect slightly more swelling and tenderness for 2–3 days. Drink cool/lukewarm fluids directly from a cup.',
          },
          {
            key: 'mi-diet-protein',
            heading: 'Protein-Rich Soft Foods',
            text: 'Choose soft nourishing foods like dal, curd, blended soups, soft eggs, mashed paneer, and oats.',
          },
        ],
      },
      {
        key: 'immediate_implant',
        label: 'Immediate Implant Placement',
        clinicalSummary: 'Combined extraction-socket and implant-stability precautions.',
        instructions: [
          {
            key: 'ii-clot-implant',
            heading: 'Protect Socket & Implant',
            text: 'Avoid touching the gum edge and do not chew on that site at all. Watch for rising pain, bad taste, or looseness.',
          },
          {
            key: 'ii-dry-clean',
            heading: 'Gentle Cleaning',
            text: 'Clean nearby teeth carefully without poking the gap; use only the gentle rinse routine advised after 24 hours.',
          },
        ],
      },
      {
        key: 'immediate_loading',
        label: 'Immediate Loading / Temporary Prosthesis',
        clinicalSummary: 'Strict soft-diet and zero-overload rules under temporary teeth.',
        instructions: [
          {
            key: 'il-no-hard-load',
            heading: 'Strict Soft Diet',
            text: 'Even though temporary teeth look permanent, implants are still healing. Avoid hard, crunchy, or sticky foods completely until cleared.',
          },
          {
            key: 'il-high-bite',
            heading: 'Watch for Looseness',
            text: 'Call promptly if the temporary tooth feels loose, clicks, or hits high when closing.',
          },
        ],
      },
      {
        key: 'full_mouth_implant',
        label: 'Full-Mouth Implant Rehabilitation',
        clinicalSummary: 'Full-arch healing diet, bridge hygiene, and staged reviews.',
        instructions: [
          {
            key: 'fm-diet',
            heading: 'Fork-Tender Diet',
            text: 'Eat only soft foods mashable with a fork until your dentist approves harder foods after full healing.',
          },
          {
            key: 'fm-hygiene-bridge',
            heading: 'Clean Under the Bridge',
            text: 'Use only the soft brushes and gentle rinses approved by your dentist; avoid strong water-flosser pressure over fresh sites.',
          },
          {
            key: 'fm-speech-schedule',
            heading: 'Speech & Reviews',
            text: 'Speech changes and extra saliva settle in 1–2 weeks. Attend every scheduled check-up for bite and screw verification.',
          },
        ],
      },
    ],
  },
  {
    category: 'Surgical Extraction',
    displayName: 'Surgical Extraction',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Transalveolar extraction with flap, bone removal, or tooth sectioning.',
    isSurgical: true,
    instructions: [
      {
        key: 'sx-gauze',
        heading: 'Gauze Pressure',
        text: 'Bite firmly on gauze for 45–60 minutes. If active bright-red bleeding continues, use fresh damp sterile gauze for 30–45 minutes.',
      },
      {
        key: 'sx-clot-wound',
        heading: 'Protect the Wound & Clot',
        text: 'Do not poke the socket, flap, or stitches with your tongue, fingers, or toothbrush.',
      },
      {
        key: 'sx-no-spit',
        heading: 'No Spitting, Rinsing, or Straws',
        text: 'Avoid spitting and vigorous rinsing for 24 hours, and skip straws for at least 72 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'sx-swelling',
        heading: 'Swelling & Cold Compress',
        text: 'Swelling peaks around days 2–3. Use a cloth-wrapped ice pack (15 min on, 15 min off) on day 1; gentle warmth may ease stiffness after 48 hours.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'sx-diet',
        heading: 'Soft Diet (3–5 Days)',
        text: 'Wait until numbness clears. Eat soft, cool/lukewarm foods on the opposite side; avoid hot, spicy, crunchy, or seedy items.',
      },
      {
        key: 'sx-hygiene',
        heading: 'Hygiene & Salt-Water Rinse',
        text: 'Brush other teeth gently from tomorrow. After 24 hours, gently rinse with lukewarm salt water 2–3 times daily after meals.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'sx-smoking',
        heading: 'No Tobacco or Alcohol',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for at least 72 hours (ideally 5–7 days).',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'sx-meds',
        heading: 'Medicines',
        text: 'Take only prescribed medicines at exact timings. Do not alter blood thinners or daily drugs without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'sx-activity',
        heading: 'Rest',
        text: 'Keep your head elevated tonight and avoid heavy lifting, bending, or workouts for 48–72 hours.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'sx-sutures',
        heading: 'Stitches & Review',
        text: 'Leave stitches alone and attend your follow-up (typically ~7 days) for healing check and suture removal.',
      },
      {
        key: 'sx-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, fever, pus, worsening pain, swelling after day 3, or lasting numbness. Seek emergency care for trouble breathing or swallowing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Impacted Tooth Removal',
    displayName: 'Impacted Tooth / Wisdom Tooth Removal',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Removal of impacted third molar or ectopic tooth.',
    isSurgical: true,
    instructions: [
      {
        key: 'imp-t-gauze',
        heading: 'Gauze Pressure',
        text: 'Bite firmly on gauze for 45–60 minutes. Replace with fresh damp sterile gauze for 30–45 minutes if bright-red bleeding continues.',
      },
      {
        key: 'imp-t-clot',
        heading: 'Protect Clot & Stitches',
        text: 'Keep tongue, fingers, and toothbrush bristles away from the back socket and stitches.',
      },
      {
        key: 'imp-t-no-spit',
        heading: 'No Spitting, Rinsing, or Straws',
        text: 'Avoid forceful spitting or rinsing for 24 hours, and avoid straws for at least 72 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'imp-t-swelling-trismus',
        heading: 'Swelling & Jaw Stiffness',
        text: 'Swelling, mild bruising, and tight mouth opening are common on days 2–3. Use ice packs on day 1; do not force your jaw open.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'imp-t-diet',
        heading: 'Soft Diet (4–7 Days)',
        text: 'Wait until numbness fades. Eat small spoonfuls of soft, cool/lukewarm foods on the opposite side; avoid hard, spicy, or hot foods.',
      },
      {
        key: 'imp-t-hygiene',
        heading: 'Gentle Cleaning',
        text: 'Brush front and opposite teeth gently from tomorrow. After 24 hours, rinse softly with lukewarm salt water after meals.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'imp-t-smoking',
        heading: 'No Tobacco or Alcohol (5–7 Days)',
        text: 'Avoid smoking, vaping, tobacco, and alcohol to lower the risk of painful dry socket.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'imp-t-dry-socket',
        heading: 'Dry Socket Alert',
        text: 'Call us if throbbing pain worsens on days 2–5, spreads to the ear, or causes a bad taste or odor.',
      },
      {
        key: 'imp-t-meds-activity',
        heading: 'Medicines & Rest',
        text: 'Take prescribed medicines on time, elevate your head tonight, and avoid heavy exercise for 48–72 hours.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'imp-t-nerve-sinus',
        heading: 'Sinus & Nerve Care',
        text: 'For upper teeth near the sinus, avoid blowing your nose and sneeze open-mouthed. Report any lip, chin, or tongue numbness lasting past recovery.',
      },
      {
        key: 'imp-t-followup',
        heading: 'Follow-Up Visit',
        text: 'Attend your review appointment for wound check and suture removal if needed.',
      },
      {
        key: 'imp-t-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call urgently for uncontrolled bleeding, worsening swelling after day 3, fever, pus, or worsening jaw stiffness. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Incision and Drainage',
    displayName: 'Incision and Drainage (I&D)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Surgical drainage of dental abscess. Ensure definitive source control is planned.',
    isSurgical: true,
    instructions: [
      {
        key: 'id-drain',
        heading: 'Allow Drainage',
        text: 'Slight blood-stained or yellowish drainage is normal for 24–48 hours. Do not squeeze or press the swollen gum.',
      },
      {
        key: 'id-drain-piece',
        heading: 'Surgical Drain (If Placed)',
        text: 'Never pull out a soft drain yourself. Attend your review so your dentist can remove it safely.',
      },
      {
        key: 'id-bleeding',
        heading: 'Mild Oozing',
        text: 'Use gentle pressure with clean damp sterile gauze only if slight bleeding continues.',
      },
      {
        key: 'id-rinsing',
        heading: 'Warm Salt-Water Rinses',
        text: 'Once cleared (usually next morning), rinse softly with lukewarm salt water 3–4 times daily after meals. Do not spit forcefully.',
      },
      {
        key: 'id-diet',
        heading: 'Soft Diet & Fluids',
        text: 'Wait until numbness clears. Eat soft, lukewarm bland foods on the opposite side and drink plenty of fluids.',
      },
      {
        key: 'id-swelling-temp',
        heading: 'Swelling Care',
        text: 'Swelling should soften over 2–3 days. Avoid strong hot pads on your face unless instructed by your dentist.',
      },
      {
        key: 'id-meds',
        heading: 'Finish Prescribed Medicines',
        text: 'Take every prescribed dose on schedule and finish any antibiotic course completely—do not stop early.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'id-hygiene',
        heading: 'Hygiene & No Tobacco',
        text: 'Brush other teeth gently and avoid smoking, vaping, tobacco, and alcohol while healing.',
      },
      {
        key: 'id-source-control',
        heading: 'Complete Definitive Treatment',
        text: 'Return for follow-up to treat the root cause (RCT or extraction) so the infection does not come back.',
      },
      {
        key: 'id-warning',
        heading: 'Emergency Warning Signs',
        text: 'Seek emergency care immediately for rapid swelling toward the eye/neck/under-tongue, trouble swallowing or breathing, muffled voice, or high fever.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Oral Biopsy',
    displayName: 'Oral Biopsy',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Confirm histopathology report review date and suture removal appointment.',
    isSurgical: true,
    instructions: [
      {
        key: 'bx-gauze',
        heading: 'Bleeding Control',
        text: 'Hold gentle pressure with gauze for 30–45 minutes. Call if bright-red bleeding continues after another 30 minutes of firm pressure.',
      },
      {
        key: 'bx-protect',
        heading: 'Protect Site & Stitches',
        text: 'Do not poke the biopsy spot or stretch your lip/cheek to look at the stitches.',
      },
      {
        key: 'bx-no-rinse',
        heading: 'No Spitting, Rinsing, or Straws (24 Hours)',
        text: 'Avoid forceful spitting, vigorous rinsing, and straws for the first 24 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'bx-diet',
        heading: 'Soft, Bland Diet (2–3 Days)',
        text: 'Wait until numbness clears. Avoid hot, spicy, sour, acidic, salty, or crunchy foods that sting the site.',
      },
      {
        key: 'bx-hygiene',
        heading: 'Gentle Rinses',
        text: 'Brush other teeth carefully. After 24 hours, gently rinse with lukewarm salt water 2–3 times daily after meals.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'bx-smoking',
        heading: 'No Tobacco or Alcohol',
        text: 'Avoid smoking, chewing tobacco, paan, and alcohol while the tissue heals.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'bx-pain-swelling',
        heading: 'Comfort & Medicines',
        text: 'Mild soreness is normal. Use a wrapped cold compress briefly on day 1 and take only prescribed medicines.',
      },
      {
        key: 'bx-report',
        heading: 'Review Lab Report',
        text: 'Always attend your follow-up visit to review the biopsy lab report in person, even if the spot looks healed.',
      },
      {
        key: 'bx-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, spreading redness, fever, pus, open stitches, or severe pain. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Frenectomy',
    displayName: 'Frenectomy (Lip / Tongue Tie Release)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Include gentle stretching exercises ONLY if demonstrated by the dentist.',
    isSurgical: true,
    instructions: [
      {
        key: 'fr-bleed',
        heading: 'Bleeding Control',
        text: 'Apply gentle pressure with clean gauze if slight oozing occurs. Do not repeatedly pull your lip or tongue to check.',
      },
      {
        key: 'fr-wound-look',
        heading: 'Normal Healing Patch',
        text: 'A soft whitish/pale yellow patch commonly forms while healing. Do not scrape or rub it off if there is no fever or worsening pain.',
      },
      {
        key: 'fr-diet',
        heading: 'Soft, Cool Diet (2–4 Days)',
        text: 'Wait until numbness clears. Eat soft cool/lukewarm foods; avoid spicy, acidic, hot, or crunchy foods.',
      },
      {
        key: 'fr-no-straw-spit',
        heading: 'No Straws or Spitting (24 Hours)',
        text: 'Avoid straws, forceful spitting, and vigorous rinsing for the first 24 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'fr-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Brush teeth gently near the area. After 24 hours, rinse softly with lukewarm salt water 2–3 times daily.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'fr-mobility',
        heading: 'Exercises (Only If Advised)',
        text: 'Perform gentle stretching exercises ONLY if demonstrated by your dentist. Do not pull on stitches.',
      },
      {
        key: 'fr-meds-swelling',
        heading: 'Swelling & Medicines',
        text: 'Mild lip/under-tongue swelling is normal. Use a wrapped cold compress briefly on day 1 and take prescribed medicines.',
      },
      {
        key: 'fr-smoking',
        heading: 'No Tobacco or Alcohol',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for 5–7 days.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'fr-followup',
        heading: 'Follow-Up Visit',
        text: 'Leave stitches undisturbed and attend your scheduled healing review.',
      },
      {
        key: 'fr-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call for heavy bleeding, worsening swelling, fever, pus, or torn stitches. Seek emergency care for rapid under-tongue/neck swelling or trouble breathing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Alveoloplasty',
    displayName: 'Alveoloplasty (Bone Contouring)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'Surgical ridge bone contouring, often pre-prosthetic.',
    isSurgical: true,
    instructions: [
      {
        key: 'alv-gauze',
        heading: 'Gauze Pressure',
        text: 'Hold firm pressure on gauze for 45–60 minutes. Replace with fresh damp sterile gauze if bright-red bleeding persists.',
      },
      {
        key: 'alv-wound',
        heading: 'Protect Ridge & Stitches',
        text: 'Do not poke or rub the smoothed ridge or pull your cheek back repeatedly.',
      },
      {
        key: 'alv-no-rinse',
        heading: 'No Spitting, Rinsing, or Straws',
        text: 'Avoid forceful spitting, vigorous rinsing, and straws for 24–48 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'alv-swelling',
        heading: 'Swelling & Cold Pack',
        text: 'Swelling peaks on days 2–3. Use cloth-wrapped ice packs (15 min on, 15 min off) on day 1 and sleep slightly elevated.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'alv-diet',
        heading: 'Soft Diet (5–7 Days)',
        text: 'Wait until numbness clears. Eat soft cool/lukewarm foods; avoid hot, spicy, sharp, or hard items.',
      },
      {
        key: 'alv-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Skip brushing over stitches on day 1. After 24 hours, gently bathe with lukewarm salt water 2–3 times daily.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'alv-denture',
        heading: 'Immediate Denture (If Placed)',
        text: 'Follow your dentist’s wear schedule. Do not force a loose or painful denture onto sore gums.',
      },
      {
        key: 'alv-smoking',
        heading: 'No Tobacco or Alcohol',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for 5–7 days.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'alv-meds-activity',
        heading: 'Medicines & Rest',
        text: 'Take prescribed medicines as directed and avoid heavy lifting or workouts for 48–72 hours.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'alv-bone-spicules',
        heading: 'Tiny Sharp Bone Edges',
        text: 'Do not pick at any small rough edge during healing—let your dentist smooth it comfortably.',
      },
      {
        key: 'alv-followup',
        heading: 'Follow-Up Visit',
        text: 'Attend your review for ridge check and suture removal if needed.',
      },
      {
        key: 'alv-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, fever, pus, open stitches, or swelling worsening after day 3. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Minor Oral Surgery',
    displayName: 'Minor Oral Surgery (General)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote: 'General minor oral surgery post-op guidance.',
    isSurgical: true,
    instructions: [
      {
        key: 'mos-gauze',
        heading: 'Gauze Pressure',
        text: 'Hold steady pressure on gauze for 30–45 minutes. Call if active bright-red bleeding continues after a fresh pad.',
      },
      {
        key: 'mos-protect',
        heading: 'Protect Wound & Stitches',
        text: 'Keep tongue, fingers, and toothbrush bristles away from the site and stitches.',
      },
      {
        key: 'mos-no-spit',
        heading: 'No Spitting, Rinsing, or Straws (24 Hours)',
        text: 'Avoid forceful spitting, vigorous rinsing, and straws for the first 24 hours.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'mos-swelling',
        heading: 'Cold Compress',
        text: 'Use cloth-wrapped ice packs (15 min on, 15 min off) during the first 6–8 hours and sleep slightly elevated.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'mos-diet',
        heading: 'Soft Diet (2–5 Days)',
        text: 'Wait until numbness clears. Eat soft, cool/lukewarm foods away from the site; avoid hot, spicy, or crunchy items.',
      },
      {
        key: 'mos-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Brush remaining teeth gently. After 24 hours, rinse softly with lukewarm salt water 2–3 times daily.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'mos-smoking',
        heading: 'No Tobacco or Alcohol',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for at least 72 hours (ideally 5–7 days).',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'mos-meds-activity',
        heading: 'Medicines & Rest',
        text: 'Take prescribed medicines on schedule and skip heavy workouts for 24–48 hours.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'mos-followup',
        heading: 'Follow-Up Visit',
        text: 'Attend your scheduled review for healing check and suture removal if applicable.',
      },
      {
        key: 'mos-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, fever, pus, worsening pain/swelling after day 3, or prolonged numbness. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Bone Grafting',
    displayName: 'Bone Grafting',
    libraryGroup: 'Extractions & Implants',
    clinicalNote: 'Standalone bone grafting / ridge preservation instructions.',
    isSurgical: true,
    instructions: [
      {
        key: 'bg-only-gauze',
        heading: 'Gentle Bleeding Control',
        text: 'Bite gently on gauze for 30–45 minutes. Do not chew on or probe the grafted site.',
      },
      {
        key: 'bg-only-granules',
        heading: 'Tiny Surface Granules',
        text: 'A few tiny sand-like particles in saliva can be normal. Do not wipe them; call if a large amount comes out.',
      },
      {
        key: 'bg-only-membrane',
        heading: 'Protect Stitches & Membrane',
        text: 'Do not pull your lip or cheek outward to inspect stitches, and avoid brushing directly on the graft.',
      },
      {
        key: 'bg-only-suction',
        heading: 'No Spitting or Straws (48 Hours)',
        text: 'Avoid spitting, straws, and vigorous rinsing for 48 hours to protect the graft.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'bg-only-swelling',
        heading: 'Swelling & Ice Packs',
        text: 'Apply a wrapped ice pack (15 min on, 15 min off) on day 1 and elevate your head for 2 nights.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'bg-only-diet',
        heading: 'Soft Diet (5–7 Days)',
        text: 'Wait until numbness fades. Eat soft, lukewarm foods strictly on the opposite side.',
      },
      {
        key: 'bg-only-hygiene',
        heading: 'Gentle Rinsing',
        text: 'Brush other teeth gently. After 24–48 hours, tilt lukewarm salt water or prescribed rinse gently—no forceful swishing.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'bg-only-smoking',
        heading: 'No Tobacco or Alcohol (7–14 Days)',
        text: 'Tobacco severely reduces graft healing—avoid smoking, vaping, and alcohol completely.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'bg-only-activity',
        heading: 'Rest & Medicines',
        text: 'Avoid heavy lifting and intense exercise for 48–72 hours. Take prescribed medicines exactly as directed.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'bg-only-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call promptly for heavy bleeding, fever, pus, exposed white membrane, loose stitches, or worsening pain/swelling after day 3. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Sinus Lift',
    displayName: 'Sinus Lift',
    libraryGroup: 'Extractions & Implants',
    clinicalNote: 'Strict maxillary sinus elevation precautions.',
    isSurgical: true,
    instructions: [
      {
        key: 'sl-only-no-blow',
        heading: 'Do NOT Blow Your Nose',
        text: 'Avoid blowing your nose for 2–4 weeks (or as advised) to protect the lifted sinus membrane.',
      },
      {
        key: 'sl-only-sneeze',
        heading: 'Sneeze With Mouth Open',
        text: 'Never hold a sneeze back. Always keep your mouth open when sneezing to prevent sinus pressure.',
      },
      {
        key: 'sl-only-suction',
        heading: 'No Straws or Suction (2 Weeks)',
        text: 'Avoid straws, forceful spitting, sucking candies, playing wind instruments, or blowing balloons.',
        dedupeTag: 'no_straw_24h',
      },
      {
        key: 'sl-only-nasal-drainage',
        heading: 'Mild Nasal Drainage',
        text: 'Blot mild pink nostril drainage gently with a tissue. Do not sniff hard or use unprescribed nasal sprays.',
      },
      {
        key: 'sl-only-swelling',
        heading: 'Swelling & Ice Packs',
        text: 'Use wrapped ice packs (15 min on, 15 min off) on day 1 and keep your head elevated for 2–3 nights.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'sl-only-diet',
        heading: 'Soft Diet (5–7 Days)',
        text: 'Wait until numbness clears. Eat soft, lukewarm foods on the opposite side; avoid crunchy, hot, or spicy items.',
      },
      {
        key: 'sl-only-hygiene',
        heading: 'Gentle Hygiene',
        text: 'Do not brush over stitches. After 24 hours, tip gentle salt water softly—do not swish or spit hard.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'sl-only-smoking',
        heading: 'No Tobacco or Alcohol (2 Weeks)',
        text: 'Avoid smoking, vaping, tobacco, and alcohol to protect sinus healing.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'sl-only-activity',
        heading: 'Activity & Travel Limits',
        text: 'Avoid bending below the waist, heavy lifting, swimming, diving, or unapproved flights during early healing.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'sl-only-warning',
        heading: 'Urgent Warning Signs',
        text: 'Call urgently for heavy nosebleeds, liquid entering your nose when drinking, severe cheek/eye pain, fever, or worsening swelling. Seek emergency care for breathing or swallowing trouble.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
];
