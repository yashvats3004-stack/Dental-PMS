import type { PostOpTemplateDefinition } from './types';

export const EXTRACTIONS_AND_SURGERY_TEMPLATES: PostOpTemplateDefinition[] = [
  {
    category: 'Tooth Extraction',
    displayName: 'Tooth Extraction (Simple / Routine)',
    libraryGroup: 'Extractions & Implants',
    clinicalNote:
      'Simple intra-alveolar extraction under local anesthesia. Add the optional Surgical / Wisdom Tooth section only when mucoperiosteal flap, bone removal, or sectioning was performed.',
    isSurgical: true,
    instructions: [
      {
        key: 'ext-gauze',
        heading: 'Gauze Pressure and Bleeding Control',
        text: 'Bite firmly and steadily on the sterile gauze pad placed over the extraction site for 30 to 45 minutes (or for the exact time advised by your dentist). Keep gentle, constant pressure without talking or checking the pad repeatedly, as this helps bleeding stop and allows a firm clot to form. Mild pink or blood-stained saliva is normal for the first 24 hours. If bright red, active bleeding continues after removing the first pad, place a fresh dampened sterile gauze pad directly over the socket and bite firmly for another 30 minutes. Contact the clinic promptly if heavy bleeding continues despite firm pressure.',
      },
      {
        key: 'ext-clot',
        heading: 'Protect the Blood Clot',
        text: 'After a tooth is removed, a natural blood clot forms inside the empty socket. This clot acts as a protective bandage for the underlying bone and nerves and is essential for proper healing. Do not poke, suck, or disturb the socket with your tongue, fingers, toothpicks, tissues, or toothbrush bristles while it heals.',
      },
      {
        key: 'ext-no-rinse',
        heading: 'Avoid Spitting and Vigorous Rinsing (First 24 Hours)',
        text: 'For the first 24 hours after your extraction, do not spit forcefully, swish water around your mouth, gargle vigorously, or repeatedly swallow with suction. Forceful mouth movements create pressure changes that can pull the protective blood clot out of the socket and restart bleeding. If saliva gathers in your mouth, gently swallow it or let it rest on a tissue and blot your lips carefully.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'ext-straw',
        heading: 'Avoid Drinking Through Straws',
        text: 'Do not use a drinking straw for at least the first 48 to 72 hours (longer if advised after a difficult extraction). The suction created by using a straw can easily dislodge the blood clot, leading to fresh bleeding or a painful healing condition known as dry socket. Sip cool or lukewarm drinks directly from a cup or spoon instead.',
        dedupeTag: 'no_straw_24h',
      },
      {
        key: 'ext-smoking',
        heading: 'Avoid Smoking, Vaping, and Tobacco',
        text: 'Avoid smoking, vaping, chewing tobacco, and all nicotine products for at least 72 hours—and ideally for 5 to 7 days—after your extraction. Both the suction of inhaling and the chemicals in tobacco reduce blood flow to the healing gums, significantly slow down tissue recovery, increase the chance of infection, and are a leading cause of painful dry socket.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'ext-diet',
        heading: 'Diet and Food Choices',
        text: 'Wait until the numbness in your lips, tongue, and cheeks has completely worn off before eating so you do not accidentally bite yourself. For the first 24 to 48 hours, choose soft, cool or lukewarm foods that require minimal chewing—such as curd (yogurt), khichdi, soft well-cooked rice, dal, mashed potatoes, oats, smooth soups allowed to cool, or soft fruit smoothies eaten with a spoon. Avoid very hot drinks or food, spicy or acidic items, and hard, crunchy, sharp, or seedy foods (such as chips, nuts, popcorn, toast crusts, or small seeds) that can scratch the socket or become trapped inside it.',
      },
      {
        key: 'ext-chewing',
        heading: 'Chewing Side',
        text: 'Chew on the opposite side of your mouth until the extraction area feels comfortable and no longer tender. Gradually return to your usual diet over the next several days as healing allows, while continuing to avoid chewing hard or sharp foods directly over the healing socket until the gums have closed comfortably.',
      },
      {
        key: 'ext-hygiene',
        heading: 'Brushing and Oral Hygiene',
        text: 'Keeping the rest of your mouth clean supports faster healing and lowers infection risk. On the day of the extraction, avoid brushing directly over the socket. Starting the next morning, brush your remaining teeth carefully with a soft-bristled toothbrush, moving slowly around the teeth next to the extraction site so the bristles do not irritate or injure the healing gum.',
      },
      {
        key: 'ext-saline',
        heading: 'Gentle Warm Salt-Water Rinses (After 24 Hours)',
        text: 'Do not rinse on the day of your extraction. Beginning 24 hours after the procedure (unless your dentist advises a different schedule), dissolve half a teaspoon of regular salt in a glass of lukewarm water. Gently tilt your head side to side so the liquid bathes the area without vigorous swishing, then let the water drain gently into the sink rather than spitting forcefully. You may repeat this 2 to 3 times a day after meals for the next several days to keep the area clean and soothe the gums.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'ext-swelling',
        heading: 'Swelling and Cold Compress Care',
        text: 'Mild cheek swelling or firmness near the extraction site is a normal part of the body’s healing response, especially over the first 2 to 3 days. On the first day (first 6 to 8 hours after leaving the clinic), place a cold compress or an ice pack wrapped in a clean soft cloth against the outside of your cheek for 15 minutes on, then 15 minutes off. Never place ice directly onto bare skin. Swelling should begin settling gradually after the peak phase; contact your dentist if swelling continues to grow larger, feels very hard and hot, or makes opening your mouth increasingly difficult.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'ext-pain',
        heading: 'Pain Management and Prescribed Medications',
        text: 'Mild to moderate soreness around the socket and jaw is expected once the numbing medicine wears off. Take only the medications specifically prescribed or approved by your dentist, following the exact dose, timing, and duration written on your prescription. Do not take extra painkillers, combine similar medicines without checking first, or assume you need antibiotics unless your dentist has prescribed them. If you take regular prescription medicines such as blood thinners, do not stop or alter them on your own without consulting your prescribing physician and dentist.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'ext-activity',
        heading: 'Rest and Physical Activity',
        text: 'Plan to rest quietly for the remainder of the day. Avoid heavy lifting, bending down repeatedly, running, gym workouts, or strenuous physical labor for at least 24 to 48 hours after extraction. Vigorous activity raises blood pressure and heart rate, which can trigger fresh bleeding, throbbing discomfort, and extra swelling at the socket. When resting or sleeping the first night, keeping your head slightly elevated on an extra pillow can help reduce oozing and puffiness.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'ext-dry-socket',
        heading: 'Recognizing Dry Socket',
        text: 'Dry socket happens when the protective blood clot is lost too early or fails to form properly, leaving the bone underneath exposed to air and food. Watch for steady, throbbing pain that starts or sharply worsens 2 to 5 days after the extraction (often after initial discomfort was improving), pain radiating toward your ear, eye, temple, or neck, an unpleasant taste in your mouth, or bad breath. If you notice these signs, contact the clinic—dry socket is not solved by home rinsing alone, and a dentist can place a soothing dressing to relieve pain and support healing.',
      },
      {
        key: 'ext-sutures',
        heading: 'Care of Stitches (Sutures)',
        text: 'If your dentist placed stitches to help close the gum, leave them strictly alone—do not tug on them with your fingers, tongue, or toothbrush. Some stitches dissolve naturally over 1 to 2 weeks, while others require a brief, comfortable removal visit. Keep the surrounding teeth clean with gentle rinsing after 24 hours, and make sure to attend your scheduled review or suture-removal appointment.',
      },
      {
        key: 'ext-alcohol',
        heading: 'Avoid Alcohol and Carbonated Drinks Initially',
        text: 'Avoid alcoholic beverages for at least 48 to 72 hours (and longer while taking any prescribed medications that advise against alcohol) because alcohol irritates raw gum tissue and can interfere with clotting and prescribed medicines. Also avoid fizzy or carbonated drinks during the first 24 to 48 hours, as the bubbles can disturb the fresh clot.',
      },
      {
        key: 'ext-warning',
        heading: 'Warning Signs — When to Contact Us Urgently',
        text: 'Contact your dentist right away if you experience persistent heavy bleeding that does not slow after firm gauze pressure, pain that keeps getting worse after several days instead of improving, swelling that spreads or increases after the first 2 to 3 days, fever or chills, pus or a foul-smelling discharge from the socket, a rash or upset reaction to prescribed medicine, or new numbness lasting well beyond the expected recovery period. Seek emergency medical care immediately if you develop difficulty swallowing, trouble breathing, or rapidly expanding swelling around your face, neck, or throat.',
        dedupeTag: 'emergency_warning',
      },
    ],
    addOns: [
      {
        key: 'surgical_wisdom_ext',
        label: 'Surgical / Wisdom Tooth Extraction',
        clinicalSummary:
          'Additional flap, bone removal, tooth sectioning, trismus, and neurosensory precautions for surgical or third-molar extractions.',
        instructions: [
          {
            key: 'surg-add-swelling',
            heading: 'Expected Deeper Swelling and Jaw Stiffness',
            text: 'Because surgical and wisdom tooth extractions involve working carefully around the surrounding gum and bone, noticeable cheek swelling, mild bruising on the skin, and temporary jaw stiffness (reduced mouth opening) are common during the first several days. Continue cold compresses on day 1; after the first 48 hours, a gentle warm cloth over the cheek may help relax tight jaw muscles if advised by your dentist.',
          },
          {
            key: 'surg-add-mouth-open',
            heading: 'Avoid Forcing Your Jaw Wide Open',
            text: 'Temporary tightness when opening your mouth can last several days after lower wisdom tooth surgery. Eat smaller spoonfuls of soft food and avoid forcing your jaw open wide. Gentle, comfortable movement usually returns gradually as swelling subsides.',
          },
          {
            key: 'surg-add-extended-diet',
            heading: 'Extended Soft Diet for 4 to 7 Days',
            text: 'Stay on soft, easy-to-chew foods for several days longer than after a simple extraction, gradually reintroducing firmer textures only when you can chew comfortably on the opposite side without soreness or trapping food at the back of your mouth.',
          },
          {
            key: 'surg-add-cleaning-socket',
            heading: 'Keeping the Back Surgical Site Clean',
            text: 'Lower wisdom tooth sockets easily trap food particles. After the first 24 hours, rinse gently with lukewarm salt water after every meal. If your dentist provides a special irrigation syringe for use after several days, follow their exact instructions on when to start and flush very gently.',
          },
          {
            key: 'surg-add-bruising',
            heading: 'Skin Bruising (Discoloration)',
            text: 'Blue, purple, green, or yellowish bruising along the cheek, jawline, or upper neck can occasionally appear 2 to 4 days after surgical extraction. This is harmless trapped tissue fluid resolving normally and fades gradually over 1 to 2 weeks.',
          },
          {
            key: 'surg-add-sinus',
            heading: 'Upper Back Tooth Sinus Precaution (If Applicable)',
            text: 'If your dentist informed you that an upper back tooth root sat close to your sinus, avoid blowing your nose forcefully, holding back a sneeze (sneeze gently with your mouth open instead), playing wind instruments, or using straws for the period advised by your dentist so the healing tissue seal remains intact.',
          },
          {
            key: 'surg-add-nerve',
            heading: 'Monitoring Sensation',
            text: 'Temporary tingling or altered feeling in the lower lip, chin, or tongue is occasionally seen after removal of deeply positioned lower wisdom teeth. Tell your dentist at your follow-up—or sooner if you are concerned—if numbness does not resolve after the local anesthesia wears off.',
          },
          {
            key: 'surg-add-review',
            heading: 'Mandatory Surgical Review and Suture Check',
            text: 'Attend your scheduled post-operative review so your dentist can confirm the gums are closing cleanly, check or remove sutures if needed, and make sure there is no trapped debris or delayed healing.',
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
      'Standard endosseous dental implant placement. Select Bone Grafting, Sinus Lift, Multiple Implants, Immediate Implant, Immediate Loading, or Full-Mouth Rehab ONLY if performed for this patient.',
    isSurgical: true,
    instructions: [
      {
        key: 'imp-rest',
        heading: 'Immediate Post-Operative Care and Rest',
        text: 'Go straight home after your appointment and rest calmly for the remainder of the day. Keep your head slightly elevated while sitting or sleeping on the first night by using an extra pillow. Elevated positioning helps minimize throbbing, oozing, and facial puffiness around the implant site.',
      },
      {
        key: 'imp-gauze',
        heading: 'Gauze Pressure and Bleeding Management',
        text: 'If gauze was placed over the surgical site, bite gently but steadily on it as instructed by your dentist (usually 30 to 45 minutes). Avoid chewing on the gauze or checking it constantly. Mild pink-tinged saliva is normal during the first day. If active bright-red bleeding continues, replace with fresh dampened sterile gauze and hold steady pressure for another 30 minutes; call the clinic if bleeding does not settle.',
      },
      {
        key: 'imp-protect',
        heading: 'Protect the Surgical Site and Blood Clot',
        text: 'Leave the surgical area completely undisturbed so the gum tissue and underlying bone can begin healing smoothly around the implant. Do not touch, press, or explore the implant area, stitches, or silver healing cap with your tongue, fingers, cotton buds, or toothpicks.',
      },
      {
        key: 'imp-swelling',
        heading: 'Swelling and Cold-Compress Application',
        text: 'Mild to moderate swelling of the cheek or gum near the implant is normal and often reaches its peak around days 2 to 3 before slowly subsiding. Apply a cloth-wrapped ice pack or cold compress gently to the outside of your cheek for 15 minutes on, 15 minutes off during the first 6 to 8 hours after surgery. Never put ice directly on bare skin.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'imp-bruising',
        heading: 'Bruising and Expected Post-Surgical Changes',
        text: 'Occasional mild bruising along the cheek, lips, or jawline may develop a few days after implant surgery, along with slight jaw stiffness or tenderness when smiling or opening wide. These changes are a normal response to healing tissues and generally fade gradually over the following 1 to 2 weeks.',
      },
      {
        key: 'imp-diet',
        heading: 'Soft Diet and Suitable Food Choices',
        text: 'Wait until numbness completely disappears before eating so you do not injure your lip, cheek, or tongue. For the first 3 to 7 days (or longer if advised for more complex surgery), choose soft, nutritious, lukewarm or cool foods such as curd (yogurt), khichdi, dal, soft well-cooked rice, mashed vegetables, soft scrambled eggs, paneer bhurji, oats, and cooled blended soups. Avoid very hot beverages, spicy sauces, crunchy chips, nuts, sticky sweets, and small seeds that can slip under the gums or near stitches.',
      },
      {
        key: 'imp-no-chew',
        heading: 'Avoid Chewing Over the Implant Site',
        text: 'Do not chew food directly over the newly placed implant site during the initial healing phase. Chew gently on the opposite side of your mouth until your dentist confirms the area has healed sufficiently and advises you how to progress safely.',
      },
      {
        key: 'imp-no-pressure',
        heading: 'Avoid Pressure on the Implant and Healing Abutment',
        text: 'A dental implant depends on a quiet, stable healing phase so the jawbone can bond firmly to it (a process called osseointegration). Do not bite on pens, fingernails, hard crusts, or utensils, and avoid pressing on the visible metal healing abutment or cover screw with your tongue or fingers. Unwanted micromovement during early healing can delay or jeopardize implant bonding.',
      },
      {
        key: 'imp-hygiene',
        heading: 'Oral Hygiene Around the Implant Site',
        text: 'Keeping the rest of your mouth very clean reduces the bacteria around the surgical site. Starting the day after surgery, brush your remaining natural teeth normally using a soft-bristled toothbrush, while staying gentle around the implant gum line. Avoid scrubbing directly over the stitches or healing abutment until your dentist shows you when and how to clean it softly.',
      },
      {
        key: 'imp-mouthwash',
        heading: 'Use Prescribed Mouthwash Only as Directed',
        text: 'If your dentist prescribed a medicated antiseptic mouthwash (such as chlorhexidine), start using it only at the time advised (often 24 hours after surgery) and follow the exact dose and duration on your prescription. Let the liquid bathe the area gently without forceful gargling or spitting. Do not use strong, alcohol-based over-the-counter mouthwashes unless approved by your dentist, as they can sting and irritate healing tissue.',
      },
      {
        key: 'imp-no-rinse',
        heading: 'Avoid Vigorous Rinsing, Spitting, and Straws Initially',
        text: 'During the first 24 hours after surgery, do not spit forcefully, swish vigorously, or drink through straws. Suction and strong mouth pressure can disturb the healing blood clot and loosen fragile gum edges around the implant.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'imp-smoking',
        heading: 'Strictly Avoid Smoking, Vaping, and Tobacco',
        text: 'Avoid smoking, vaping, chewing tobacco, and all nicotine products during the early implant healing period—ideally for at least 2 weeks or longer as discussed with your dentist. Tobacco and nicotine sharply reduce blood supply to the jawbone and gums, slow healing, increase infection risk, and significantly raise the chance of early implant failure.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'imp-meds',
        heading: 'Medication Adherence',
        text: 'Take only the medications prescribed by your dentist—following the exact dose, interval, and full course shown on your prescription. Complete any prescribed antibiotic course only if one was prescribed for your procedure, and do not add extra painkillers without checking for duplicates. Never stop prescribed blood thinners or regular daily medicines without guidance from your prescribing doctor and dentist.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'imp-activity',
        heading: 'Physical Activity and Exercise Restrictions',
        text: 'Avoid strenuous workouts, running, swimming, contact sports, heavy lifting, and excessive bending for at least 48 to 72 hours (longer for bone graft or sinus lift surgery). Raising your heart rate and blood pressure early on can restart bleeding and increase swelling or throbbing around the implant site.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'imp-sutures',
        heading: 'Care of Sutures and Surgical Dressing',
        text: 'If stitches or a protective surgical dressing were placed, avoid pulling, poking, or lifting your lip repeatedly to inspect them, as stretching the cheek puts tension on the wound edges. Let stitches stay undisturbed until they dissolve naturally or are comfortably removed at your follow-up visit.',
      },
      {
        key: 'imp-temp-prosthesis',
        heading: 'Temporary Prosthesis Precautions (If Applicable)',
        text: 'If you wear a removable partial denture, flipper, or temporary appliance over the implant area, use it only as instructed by your dentist. Avoid wearing any appliance that presses hard or rocks against the healing gums, as pressure can disturb the implant beneath. Remove and clean it carefully according to your dentist’s advice, or leave it out if you notice sore spots until it can be adjusted.',
      },
      {
        key: 'imp-followup',
        heading: 'Follow-Up Visits and Implant Healing Assessment',
        text: 'Attend every scheduled review visit so your dentist can inspect the gum closure, check sutures, evaluate healing progress, and plan when your final crown or bridge can safely be placed. Healing timelines vary between patients and depend on bone quality and surgical complexity.',
      },
      {
        key: 'imp-warning',
        heading: 'Warning Signs Requiring Prompt Evaluation',
        text: 'Contact your dentist promptly if you experience heavy bleeding that continues despite firm gauze pressure, severe throbbing pain that worsens rather than improving, swelling that spreads or grows larger after the first 2 to 3 days, fever, pus or bad-tasting drainage, a loose healing abutment or implant, or persistent tingling or numbness in your lip, chin, or tongue. Seek emergency medical attention immediately for difficulty swallowing, difficulty breathing, or rapidly spreading swelling of the face or neck.',
        dedupeTag: 'emergency_warning',
      },
    ],
    addOns: [
      {
        key: 'bone_graft',
        label: 'Bone Grafting',
        clinicalSummary: 'Precautions for particulate/block bone graft and barrier membrane protection.',
        instructions: [
          {
            key: 'bg-granules',
            heading: 'Bone Graft Material Precautions',
            text: 'If bone grafting was performed, do not be alarmed if a few tiny, gritty, sand-like grains appear in your saliva or mouth during the first few days—this can occasionally happen from the surface layer of the graft. Do not rub, wipe, or press the grafted area with your tongue or fingers. If a noticeable quantity comes out or the site feels open, call the clinic for a quick check.',
          },
          {
            key: 'bg-membrane',
            heading: 'Protect the Graft Site and Avoid Suction',
            text: 'Avoid pulling your lip outward to look closely at the stitches, as tension can open the gum covering a bone graft or protective membrane. Continue avoiding straws, spitting, and vigorous rinsing for longer if advised by your dentist, and chew strictly away from the grafted area.',
          },
        ],
      },
      {
        key: 'sinus_lift',
        label: 'Sinus Lift Procedure',
        clinicalSummary: 'Strict sinus pressure precautions following direct or indirect sinus floor elevation.',
        instructions: [
          {
            key: 'sl-pressure',
            heading: 'Sinus Pressure Precautions (Very Important)',
            text: 'To protect the delicate lifted sinus membrane, do not blow your nose, do not hold your nose closed to sneeze (always sneeze gently with your mouth open), avoid drinking through straws, avoid spitting forcefully, avoid playing wind instruments, and avoid bearing down or heavy lifting for the full period specified by your dentist (commonly 2 to 4 weeks depending on the procedure).',
          },
          {
            key: 'sl-bleed-congestion',
            heading: 'Mild Nasal Congestion or Occasional Blood-Tinged Drainage',
            text: 'Slight nasal stuffiness or a very small amount of pink-tinted drainage from the nostril on the treated side can occasionally occur for a few days. Gently blot with a tissue rather than blowing. Contact your dentist before using any nasal spray or decongestant unless specifically prescribed, and call urgently if you notice persistent nosebleeds, liquid coming out of your nose when drinking, or worsening cheek/eye pressure.',
          },
        ],
      },
      {
        key: 'multiple_implants',
        label: 'Multiple Implant Placement',
        clinicalSummary: 'Broader soft-diet, swelling, and staged hygiene care for multi-implant surgery.',
        instructions: [
          {
            key: 'mi-swelling',
            heading: 'Broader Swelling and Extended Recovery Comfort',
            text: 'When several implants are placed in the same visit, facial swelling, tenderness across the jaw, and fatigue can be somewhat more noticeable than after a single implant. Plan lighter responsibilities for the first 2 to 3 days, drink plenty of cool or lukewarm fluids directly from a glass, and continue eating soft foods across both sides until chewing feels comfortable.',
          },
          {
            key: 'mi-diet-protein',
            heading: 'Nutritious Soft-Food Support',
            text: 'Choose nutrient-rich, soft foods such as dal, curd, blended soups, soft scrambled eggs, mashed paneer, oats, and smooth fruit shakes (eaten with a spoon, not a straw) so your body receives steady nourishment for healing while you avoid crunchy or hard items.',
          },
        ],
      },
      {
        key: 'immediate_implant',
        label: 'Immediate Implant Placement',
        clinicalSummary: 'Combined extraction-socket and implant-stability precautions for same-day extraction + implant.',
        instructions: [
          {
            key: 'ii-clot-implant',
            heading: 'Dual Socket and Implant Protection',
            text: 'Because your implant was placed directly into the space of a freshly removed tooth, protecting both the blood clot and the stability of the implant is especially important. Avoid disturbing the gum edge, avoid chewing on that tooth area entirely, and watch carefully for any increasing pain, bad taste, or loosening over the first few weeks.',
          },
          {
            key: 'ii-dry-clean',
            heading: 'Gentle Post-Meal Cleaning',
            text: 'Keep nearby teeth clean without poking the socket gap around the implant or healing abutment. Use only the gentle rinsing routine recommended by your dentist after the first 24 hours so tissue fills in cleanly around the new implant.',
          },
        ],
      },
      {
        key: 'immediate_loading',
        label: 'Immediate Loading / Temporary Prosthesis',
        clinicalSummary: 'Strict soft-diet and zero-overload rules to protect early osseointegration under a temporary tooth/bridge.',
        instructions: [
          {
            key: 'il-no-hard-load',
            heading: 'Strict Soft Diet on Temporary Implant Teeth',
            text: 'Although your temporary crown or bridge looks like a finished tooth, the implant beneath it is still bonding to the bone during the first several months. Stick strictly to soft, easily cut foods for the entire healing period specified by your dentist (avoid biting into apples, crusty bread, nuts, ice, tough meat, or sticky candies). Do not test how strong the temporary tooth feels by biting hard on it.',
          },
          {
            key: 'il-high-bite',
            heading: 'Watch for Looseness or Heavy Bite Pressure',
            text: 'Call the clinic promptly if the temporary tooth feels loose, rocks slightly, feels higher than your other teeth when closing, or clicks when you speak or chew. Catching minor looseness early protects the implant underneath.',
          },
        ],
      },
      {
        key: 'full_mouth_implant',
        label: 'Full-Mouth Implant Rehabilitation',
        clinicalSummary: 'Full-arch healing diet, speech adaptation, hygiene under provisional bridge, and scheduled torque/review care.',
        instructions: [
          {
            key: 'fm-diet',
            heading: 'Full-Arch Soft Healing Diet',
            text: 'Follow a soft, fork-tender diet throughout the full osseointegration phase advised by your dentist—foods you can easily mash with the back of a fork without tearing or heavy chewing. Avoid hard, crunchy, sticky, and chewy foods entirely until your final permanent teeth are placed and cleared for normal chewing.',
          },
          {
            key: 'fm-hygiene-bridge',
            heading: 'Cleaning Beneath a Fixed Full-Arch Temporary Bridge',
            text: 'Keeping food particles from collecting under your full-arch bridge protects your healing implants and gums. Use only the gentle rinses, soft brush, and cleaning tools approved by your dentist at each stage of healing (do not use strong water-flosser pressure over fresh surgical sites until your dentist clears you to start).',
          },
          {
            key: 'fm-speech-schedule',
            heading: 'Speech Adaptation and Staged Checkups',
            text: 'Temporary changes in speech, extra saliva, and getting used to the feel of full-arch teeth are normal during the first 1 to 2 weeks and improve with practice. Attend every scheduled review visit for bite checks, screw tightness verification, and tissue assessment before fabricating your final prosthesis.',
          },
        ],
      },
    ],
  },
  {
    category: 'Surgical Extraction',
    displayName: 'Surgical Extraction',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Transalveolar / surgical extraction involving flap elevation, bone guttering, or tooth sectioning. Review suture removal timing before finalizing.',
    isSurgical: true,
    instructions: [
      {
        key: 'sx-gauze',
        heading: 'Gauze Pressure and Bleeding Control',
        text: 'Keep firm, steady pressure on the sterile gauze pad over the surgical site for 45 to 60 minutes without talking or chewing on it. Slight pink-stained saliva is expected for 24 to 48 hours. If active bright-red bleeding continues, replace with fresh dampened sterile gauze and bite steadily for another 30 to 45 minutes. Call the clinic if heavy bleeding continues.',
      },
      {
        key: 'sx-clot-wound',
        heading: 'Protect the Surgical Wound and Blood Clot',
        text: 'Avoid touching or poking the socket, gum flap, or stitches with your tongue, fingers, or toothbrush bristles. A stable clot shields the bone and allows the gum flap to seal cleanly.',
      },
      {
        key: 'sx-no-spit',
        heading: 'Avoid Spitting, Vigorous Rinsing, and Straws (First 24 Hours)',
        text: 'Do not spit forcefully, swish vigorously, or drink through straws during the first 24 hours (avoid straws for at least 72 hours). Suction can dislodge the clot and stress healing sutures.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'sx-swelling',
        heading: 'Swelling, Bruising, and Cold-Compress Care',
        text: 'Facial swelling often increases over the first 48 to 72 hours before gradually resolving. Apply a cloth-wrapped ice pack on the outside cheek for 15 minutes on, 15 minutes off during the first 6 to 8 hours. Mild bruising along the jaw or cheek can occur and fades over 1 to 2 weeks. After 48 hours, a gentle warm compress may ease jaw stiffness if advised.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'sx-diet',
        heading: 'Soft, Cool-to-Lukewarm Diet',
        text: 'Wait for numbness to fully resolve before eating. Stay on soft, cool or lukewarm foods (curd, khichdi, mashed potatoes, dal, soft rice, cooled soups) for at least 3 to 5 days. Avoid hot, spicy, sharp, crunchy, or seedy foods, and chew on the opposite side.',
      },
      {
        key: 'sx-hygiene',
        heading: 'Oral Hygiene and Warm Salt-Water Rinses',
        text: 'Do not brush directly over the surgical wound on the first day. From the next morning, brush remaining teeth carefully with a soft brush. After 24 hours, gently bathe the mouth with lukewarm salt water (half teaspoon salt in a glass of lukewarm water) 2 to 3 times daily after meals, draining gently rather than spitting.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'sx-smoking',
        heading: 'Avoid Smoking, Vaping, Tobacco, and Alcohol',
        text: 'Avoid smoking, vaping, tobacco products, and alcohol for at least 72 hours (ideally 5 to 7 days) to lower the risk of dry socket, infection, and delayed wound healing.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'sx-meds',
        heading: 'Pain Control and Medication Precautions',
        text: 'Take only the medications prescribed by your dentist, following the exact dose and timing on your prescription. Do not take extra medicines without checking first, and never stop regular prescription medications (such as blood thinners) without consulting your prescribing clinician.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'sx-activity',
        heading: 'Rest and Activity Limitations',
        text: 'Rest quietly on the day of surgery and keep your head slightly elevated when sleeping the first night. Avoid heavy lifting, bending, gym workouts, or strenuous activity for 48 to 72 hours.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'sx-sutures',
        heading: 'Care of Stitches and Follow-Up',
        text: 'Leave stitches undisturbed—do not stretch your cheek repeatedly to view them. Attend your scheduled review appointment (typically around 7 days, or as advised) to check healing and remove non-dissolvable sutures.',
      },
      {
        key: 'sx-warning',
        heading: 'Emergency and Urgent Warning Signs',
        text: 'Contact your dentist promptly for heavy bleeding that will not stop with firm gauze pressure, severe pain worsening after initial improvement (possible dry socket), fever, pus, spreading swelling after 3 days, or persistent numbness. Seek emergency medical attention immediately if you have difficulty swallowing, difficulty breathing, or rapidly expanding facial or neck swelling.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Impacted Tooth Removal',
    displayName: 'Impacted Tooth / Wisdom Tooth Removal',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Removal of partially or completely impacted third molar or ectopic tooth. Monitor trismus, inferior alveolar/lingual nerve status, and upper sinus proximity if applicable.',
    isSurgical: true,
    instructions: [
      {
        key: 'imp-t-gauze',
        heading: 'Gauze Pressure and Bleeding Control',
        text: 'Bite firmly on the sterile gauze pad over the surgical site for 45 to 60 minutes. Mild pink-tinted saliva is normal over the first 24 to 48 hours. If persistent bright-red bleeding continues, place fresh dampened sterile gauze directly on the area and hold steady pressure for another 30 to 45 minutes; contact the clinic if active bleeding persists.',
      },
      {
        key: 'imp-t-clot',
        heading: 'Protect the Blood Clot and Sutures',
        text: 'Do not disturb the back socket, gum flap, or stitches with your tongue, fingers, or toothbrush bristles. Avoiding suction and trauma allows the clot to protect the bone and lowers dry socket risk.',
      },
      {
        key: 'imp-t-no-spit',
        heading: 'No Spitting, Vigorous Rinsing, or Straws',
        text: 'Do not spit forcefully or rinse vigorously during the first 24 hours, and avoid drinking straws for at least 72 hours. Let excess saliva drain gently onto a tissue or swallow normally.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'imp-t-swelling-trismus',
        heading: 'Swelling, Bruising, and Limited Mouth Opening',
        text: 'Cheek swelling, mild skin bruising, and temporary jaw stiffness (difficulty opening wide) are very common after impacted tooth removal and often peak on days 2 to 3. Use a cloth-wrapped ice pack on the cheek (15 minutes on, 15 minutes off) during the first 6 to 8 hours. Avoid forcing your jaw open; gentle warmth on the cheek after 48 hours may soothe tight muscles.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'imp-t-diet',
        heading: 'Soft Diet and Smaller Spoonfuls',
        text: 'Wait until numbness clears completely before eating. Follow a soft, cool-to-lukewarm diet (curd, khichdi, mashed potatoes, dal, soft noodles, cooled soups) for 4 to 7 days, taking small bites and chewing on the opposite side. Avoid crunchy, sharp, sticky, hot, or spicy foods.',
      },
      {
        key: 'imp-t-hygiene',
        heading: 'Keeping the Back Area Clean',
        text: 'Brush your front and opposite teeth gently starting the next morning, avoiding direct brushing on the surgical site. After 24 hours, perform gentle lukewarm salt-water rinses after meals to flush loose food without vigorous swishing.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'imp-t-smoking',
        heading: 'Avoid Smoking, Vaping, Tobacco, and Alcohol',
        text: 'Refrain from smoking, vaping, tobacco, and alcohol for at least 5 to 7 days—impacted lower wisdom tooth sites carry a higher risk of painful dry socket and delayed healing when exposed to smoke or suction.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'imp-t-dry-socket',
        heading: 'Watch for Dry Socket Symptoms',
        text: 'If you develop throbbing pain that sharply worsens 2 to 5 days after surgery, pain spreading to the ear or temple, bad breath, or an unpleasant taste, contact the clinic so your dentist can examine the socket and place soothing care if needed.',
      },
      {
        key: 'imp-t-meds-activity',
        heading: 'Medications and Rest',
        text: 'Take only the medications prescribed by your dentist at the exact dose and timing indicated. Keep your head elevated on an extra pillow the first night and avoid heavy exercise or lifting for 48 to 72 hours. Do not stop regular blood-thinning or chronic medicines without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'imp-t-nerve-sinus',
        heading: 'Sinus and Nerve Precautions',
        text: 'If your dentist noted that an upper tooth sat near the sinus, avoid blowing your nose forcefully and sneeze gently with your mouth open for the time advised. If you experience lip, chin, or tongue numbness that continues after local anesthesia should have worn off, notify your dentist promptly.',
      },
      {
        key: 'imp-t-followup',
        heading: 'Follow-Up and Suture Removal',
        text: 'Attend your scheduled post-operative review to verify clean wound closure, check or remove stitches, and address any questions about returning to your regular diet and brushing.',
      },
      {
        key: 'imp-t-warning',
        heading: 'Emergency Warning Signs',
        text: 'Call the clinic urgently for uncontrolled bleeding, worsening swelling after day 3, fever, pus discharge, severe worsening pain, or trouble opening your mouth that keeps getting worse. Seek emergency medical care immediately for difficulty swallowing, difficulty breathing, or rapid swelling of the neck or floor of the mouth.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Incision and Drainage',
    displayName: 'Incision and Drainage (I&D)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Surgical drainage of odontogenic abscess / fluctuant swelling. Ensure definitive source control (RCT or extraction) and systemic review are planned.',
    isSurgical: true,
    instructions: [
      {
        key: 'id-drain',
        heading: 'Allow the Area to Drain Cleanly',
        text: 'A small opening—and sometimes a soft temporary drain—has been placed so trapped fluid and infection can drain safely and relieve pressure. Mild blood-stained or yellowish drainage and a salty or unpleasant taste in the mouth during the first 24 to 48 hours can be part of healing. Do not squeeze, press, or poke the swollen gum with your fingers or tongue.',
      },
      {
        key: 'id-drain-piece',
        heading: 'Care of a Surgical Drain (If Placed)',
        text: 'If your dentist placed a small soft rubber or gauze drain, do not pull it out yourself. Keep the mouth clean as directed and return for your scheduled review so your dentist can confirm drainage has stopped and safely remove or adjust the drain.',
      },
      {
        key: 'id-bleeding',
        heading: 'Mild Bleeding Control',
        text: 'Slight oozing around the opening is normal initially. If mild bleeding continues, apply gentle pressure with clean dampened sterile gauze over the area as advised by your dentist without forcefully compressing the deep swelling.',
      },
      {
        key: 'id-rinsing',
        heading: 'Warm Salt-Water Rinses',
        text: 'Once your dentist confirms when to begin (commonly starting gently after the initial bleeding settles or the next morning), rinse softly with lukewarm salt water (half teaspoon salt in a glass of lukewarm water) 3 to 4 times daily after meals to keep the drainage opening clear and soothe inflamed tissue. Do not spit forcefully.',
      },
      {
        key: 'id-diet',
        heading: 'Soft Diet and Hydration',
        text: 'Wait until numbness disappears before eating. Choose soft, cool or lukewarm foods and drink plenty of water or clear liquids throughout the day. Avoid spicy, sharp, very hot, or crunchy foods that can irritate the open area, and chew on the opposite side.',
      },
      {
        key: 'id-swelling-temp',
        heading: 'Monitoring Swelling and Fever',
        text: 'Pressure and swelling should gradually soften and improve over the next 2 to 3 days as drainage continues and prescribed treatment takes effect. Follow your dentist’s advice regarding cold or warm compresses. Avoid applying strong external heat pads on an acute facial infection unless specifically instructed by your dentist.',
      },
      {
        key: 'id-meds',
        heading: 'Strict Medication Adherence',
        text: 'Take only the medications prescribed by your dentist at the exact dose, timing, and full duration listed on your prescription—do not stop a prescribed antibiotic course early just because you feel better. Never stop regular prescription medicines without medical guidance.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'id-hygiene',
        heading: 'Oral Hygiene and No Tobacco',
        text: 'Brush your remaining teeth softly with a clean toothbrush while avoiding direct pressure on the drainage site. Avoid smoking, vaping, tobacco, and alcohol while the infection is healing.',
      },
      {
        key: 'id-source-control',
        heading: 'Definitive Tooth Treatment and Follow-Up',
        text: 'Drainage relieves acute pressure, but it is important to attend your follow-up visit so the dentist can treat the underlying cause (such as root canal treatment or removal of the infected tooth). Skipping follow-up allows the infection and swelling to return.',
      },
      {
        key: 'id-warning',
        heading: 'Emergency Warning Signs (Seek Immediate Care)',
        text: 'Seek urgent emergency medical attention immediately if swelling spreads rapidly toward your eye, cheek, neck, or under your tongue, or if you develop difficulty swallowing, drooling, muffled voice, difficulty breathing, severe worsening pain, high fever, chills, or increasing trouble opening your mouth. Contact your dentist right away if swelling stops improving or gets larger.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Oral Biopsy',
    displayName: 'Oral Biopsy',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Incisional or excisional soft-tissue/hard-tissue biopsy. Confirm histopathology report review date and suture removal appointment with patient.',
    isSurgical: true,
    instructions: [
      {
        key: 'bx-gauze',
        heading: 'Bleeding Control',
        text: 'Keep gentle, steady pressure on the gauze pad over the biopsy site for 30 to 45 minutes (or as instructed). Mild blood-stained saliva can occur on the first day. If fresh active bleeding continues, hold fresh dampened sterile gauze steadily over the site for another 30 minutes and contact the clinic if it does not settle.',
      },
      {
        key: 'bx-protect',
        heading: 'Protect the Biopsy Site and Stitches',
        text: 'Avoid touching, poking, or stretching your lip or cheek repeatedly to examine the biopsy area. Leave any stitches undisturbed until they dissolve or are removed at your review appointment.',
      },
      {
        key: 'bx-no-rinse',
        heading: 'Avoid Spitting, Vigorous Rinsing, and Straws (First 24 Hours)',
        text: 'Do not spit forcefully, swish vigorously, or drink through straws for the first 24 hours so bleeding does not restart and the delicate stitches stay secure.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'bx-diet',
        heading: 'Diet and Temperature Comfort',
        text: 'Wait until numbness completely wears off before eating so you do not bite your tongue, lip, or cheek. Choose soft, cool or lukewarm bland foods (curd, soft rice, mashed potatoes, dal, cooled soups) for 2 to 3 days. Avoid hot, spicy, sour, salty, acidic (citrus/tomato), and sharp crunchy foods that can sting or scratch the biopsy site.',
      },
      {
        key: 'bx-hygiene',
        heading: 'Oral Hygiene and Gentle Rinses',
        text: 'Brush your remaining teeth gently, avoiding the stitches and biopsy wound until healing begins. Starting 24 hours after the procedure, gently rinse with lukewarm salt water (half teaspoon salt in a glass of lukewarm water) 2 to 3 times daily after meals, draining gently instead of spitting.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'bx-smoking',
        heading: 'Avoid Tobacco, Alcohol, and Irritants',
        text: 'Avoid smoking, vaping, chewing tobacco, betel nut/paan, and alcohol while the tissue heals. These irritants sting the open surface, slow healing, and increase inflammation and infection risk.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'bx-pain-swelling',
        heading: 'Swelling, Soreness, and Medications',
        text: 'Mild soreness and minor swelling at the biopsy site are expected for a few days. A cloth-wrapped cold compress on the outside cheek (15 minutes on, 15 minutes off) during the first few hours can reduce puffiness. Take only the medications prescribed by your dentist, following your prescription carefully.',
      },
      {
        key: 'bx-report',
        heading: 'Follow-Up and Pathology Report Review',
        text: 'Attend your scheduled review visit so your dentist can check healing, remove stitches if needed, and review your biopsy laboratory report with you in person. Do not assume everything is complete simply because the sore feels healed—always review the official report with your dentist.',
      },
      {
        key: 'bx-warning',
        heading: 'Warning Signs',
        text: 'Contact your dentist promptly for heavy bleeding that does not stop with firm gauze pressure, increasing swelling or spreading redness, pus or foul discharge, fever, stitches opening early, or worsening severe pain. Seek emergency medical care immediately for any difficulty swallowing or breathing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Frenectomy',
    displayName: 'Frenectomy (Lip / Tongue Tie Release)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Surgical or laser labial/lingual frenectomy. Customize specific gentle lip/tongue stretching exercises only if indicated and demonstrated by the dentist.',
    isSurgical: true,
    instructions: [
      {
        key: 'fr-bleed',
        heading: 'Bleeding Control',
        text: 'Hold gentle, steady pressure with clean sterile gauze if slight oozing occurs after the procedure (mild pink saliva is normal on day 1). Avoid lifting the lip or pulling the tongue repeatedly to check bleeding during the first few hours unless instructed.',
      },
      {
        key: 'fr-wound-look',
        heading: 'Normal Healing Appearance',
        text: 'Over the next several days, the healing site commonly develops a soft whitish or pale yellow healing patch (sometimes mistaken for pus or infection). If it feels calm without increasing throbbing pain, spreading swelling, fever, or foul odor, this pale layer is a normal part of moist mouth healing—do not scrape or rub it off.',
      },
      {
        key: 'fr-diet',
        heading: 'Soft, Non-Irritating Diet',
        text: 'Wait until numbness fully wears off before eating or drinking hot liquids so you do not injure your lip or tongue. Eat soft, cool or lukewarm foods (curd, soft khichdi, mashed potatoes, smooth soups, ice cream or cool milk without a straw) for 2 to 4 days. Avoid spicy, acidic, salty, hot, or sharp crunchy foods that sting the healing tissue.',
      },
      {
        key: 'fr-no-straw-spit',
        heading: 'Avoid Straws, Spitting, and Vigorous Rinsing Initially',
        text: 'For the first 24 hours, avoid drinking through straws, forceful spitting, and vigorous mouth rinsing so the wound edges remain calm.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'fr-hygiene',
        heading: 'Oral Hygiene and Gentle Rinsing',
        text: 'Brush your teeth gently with a soft toothbrush, taking care around the lip or tongue release site for the first few days. Starting after 24 hours, gently rinse with lukewarm salt water 2 to 3 times daily after meals without forceful swishing.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'fr-mobility',
        heading: 'Gentle Stretching / Movement (Only If Advised)',
        text: 'Follow any gentle lip or tongue movement exercises ONLY if your dentist demonstrated them and instructed you when to start. Do not force or aggressively stretch stitches.',
      },
      {
        key: 'fr-meds-swelling',
        heading: 'Comfort, Swelling, and Medications',
        text: 'Mild lip or under-tongue swelling and tenderness when talking or smiling are normal for a few days. A wrapped cold compress applied gently over the outside lip for 10 to 15 minutes at a time on day 1 can help ease swelling. Take only the medications prescribed by your dentist as directed.',
      },
      {
        key: 'fr-smoking',
        heading: 'Avoid Smoking and Irritants',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for at least 5 to 7 days, as these irritate the healing tissue and slow recovery.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'fr-followup',
        heading: 'Follow-Up and Suture Care',
        text: 'Leave any stitches alone—do not pull or trim them. Attend your scheduled review visit so your dentist can check healing progress, mobility, and suture status.',
      },
      {
        key: 'fr-warning',
        heading: 'Warning Signs',
        text: 'Contact the clinic promptly for persistent heavy bleeding, swelling that keeps worsening after 2 to 3 days, fever, pus with foul odor, severe pain, or torn stitches. Seek emergency medical attention immediately for rapidly expanding under-tongue or neck swelling, difficulty swallowing, or difficulty breathing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Alveoloplasty',
    displayName: 'Alveoloplasty (Bone Contouring)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'Surgical smoothing/contouring of alveolar ridge bone, often pre-prosthetic or alongside multiple extractions. Review denture insertion guidance if applicable.',
    isSurgical: true,
    instructions: [
      {
        key: 'alv-gauze',
        heading: 'Bleeding Control',
        text: 'Keep gentle, firm pressure on the sterile gauze pads over the surgical ridge for 45 to 60 minutes (or as directed). Mild blood-stained saliva is expected over the first 24 to 48 hours. If active bright-red bleeding continues, replace with fresh dampened sterile gauze and hold steady pressure for another 30 to 45 minutes; call the clinic if heavy bleeding continues.',
      },
      {
        key: 'alv-wound',
        heading: 'Protect the Contoured Ridge and Stitches',
        text: 'Avoid probing, rubbing, or pressing the smoothed bone ridge or stitches with your fingers or tongue. Keep your cheeks and lips relaxed rather than pulling them back repeatedly to inspect the area.',
      },
      {
        key: 'alv-no-rinse',
        heading: 'Avoid Spitting, Vigorous Rinsing, and Straws (First 24 Hours)',
        text: 'Avoid forceful spitting, vigorous swishing, and drinking straws for the first 24 to 48 hours so blood clots stay intact and stitches remain secure.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'alv-swelling',
        heading: 'Swelling, Bruising, and Cold Compresses',
        text: 'Noticeable gum and cheek swelling—and sometimes mild bruising—is normal after bone contouring and often peaks around days 2 to 3. Apply a cloth-wrapped cold compress on the outside cheek (15 minutes on, 15 minutes off) during the first 6 to 8 hours. Keep your head slightly elevated on an extra pillow when resting the first night.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'alv-diet',
        heading: 'Soft, Nourishing Diet',
        text: 'Wait until all numbness has disappeared before eating. Follow a soft, cool-to-lukewarm diet (curd, khichdi, mashed potatoes, dal, soft well-cooked rice, cooled soups) for at least 5 to 7 days. Avoid crunchy, sharp, hard, spicy, or hot foods.',
      },
      {
        key: 'alv-hygiene',
        heading: 'Gentle Oral Hygiene and Salt-Water Rinses',
        text: 'Avoid brushing directly over the surgical ridge or stitches on day 1. Starting after 24 hours, gently bathe your mouth with lukewarm salt water (half teaspoon salt in a glass of lukewarm water) 2 to 3 times daily after meals without forceful spitting, while brushing any remaining teeth carefully with a soft brush.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'alv-denture',
        heading: 'Immediate Denture / Prosthesis Care (If Placed)',
        text: 'If your dentist placed an immediate denture over the ridge, follow their exact instructions on when to keep it in and when to remove it. Do not remove it early if instructed to leave it in overnight as a protective bandage, and do not force a loose or painful denture back onto sore gums—attend your follow-up for proper adjustment.',
      },
      {
        key: 'alv-smoking',
        heading: 'Avoid Smoking, Vaping, Tobacco, and Alcohol',
        text: 'Avoid smoking, vaping, tobacco, and alcohol for at least 5 to 7 days to protect the bone and gum healing.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'alv-meds-activity',
        heading: 'Medications and Rest',
        text: 'Take only the medications prescribed by your dentist at the exact dose and schedule indicated. Avoid strenuous exercise, bending, and heavy lifting for 48 to 72 hours. Do not alter regular blood-thinning or daily medicines without medical advice.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'alv-bone-spicules',
        heading: 'Possible Tiny Sharp Edges During Healing',
        text: 'Occasionally, as gums shrink and shape during healing, a tiny rough edge of bone may become noticeable. Do not pick at it—contact the clinic so your dentist can examine it and smooth it comfortably if needed.',
      },
      {
        key: 'alv-followup',
        heading: 'Follow-Up and Suture Review',
        text: 'Attend your scheduled review visit so your dentist can evaluate ridge healing, remove stitches if needed, and guide the next steps toward your denture or restoration.',
      },
      {
        key: 'alv-warning',
        heading: 'Warning Signs Requiring Prompt Care',
        text: 'Contact your dentist right away for heavy persistent bleeding, worsening swelling after day 3, fever, pus or foul drainage, severe increasing pain, or loose/open stitches. Seek emergency medical attention immediately for difficulty swallowing, difficulty breathing, or rapidly expanding facial or neck swelling.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Minor Oral Surgery',
    displayName: 'Minor Oral Surgery (General)',
    libraryGroup: 'Minor Oral Surgery',
    clinicalNote:
      'General minor oral surgical post-operative instructions. Tailor bleeding, suture removal date, and specific surgical precautions before finalizing.',
    isSurgical: true,
    instructions: [
      {
        key: 'mos-gauze',
        heading: 'Gauze Pressure and Bleeding Control',
        text: 'Bite or hold steady pressure with the sterile gauze placed over the surgical site for 30 to 45 minutes (or as advised). Mild blood-stained saliva is normal during the first 24 hours. If active bright-red bleeding persists, replace with fresh dampened sterile gauze and hold steady pressure for another 30 minutes; call the clinic if heavy bleeding continues.',
      },
      {
        key: 'mos-protect',
        heading: 'Wound and Stitch Protection',
        text: 'Keep your tongue, fingers, and toothbrush bristles away from the surgical wound and stitches. Avoid pulling back your lip or cheek repeatedly to look at the area.',
      },
      {
        key: 'mos-no-spit',
        heading: 'Avoid Spitting, Vigorous Rinsing, and Straws',
        text: 'For the first 24 hours, avoid forceful spitting, vigorous rinsing, and drinking through straws so the protective clot and sutures remain undisturbed.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'mos-swelling',
        heading: 'Swelling and Cold Compresses',
        text: 'Mild to moderate swelling is expected over the first 2 to 3 days. Apply a cloth-wrapped ice pack externally on the cheek (15 minutes on, 15 minutes off) during the first 6 to 8 hours. Keep your head slightly elevated when resting on the first night.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'mos-diet',
        heading: 'Soft, Cool-to-Lukewarm Diet',
        text: 'Wait until numbness completely clears before eating. Eat soft, comfortable, cool or lukewarm foods for the first 2 to 5 days and chew away from the surgical site. Avoid hot, spicy, sharp, crunchy, or acidic foods.',
      },
      {
        key: 'mos-hygiene',
        heading: 'Oral Hygiene and Salt-Water Rinses',
        text: 'Brush remaining teeth gently with a soft brush while avoiding direct contact with the wound initially. Starting 24 hours post-surgery (unless instructed otherwise), rinse gently with lukewarm salt water 2 to 3 times daily after meals.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'mos-smoking',
        heading: 'Avoid Tobacco and Alcohol',
        text: 'Avoid smoking, vaping, chewing tobacco, and alcohol for at least 72 hours (ideally 5 to 7 days) so wound healing proceeds smoothly.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'mos-meds-activity',
        heading: 'Medications and Activity Restrictions',
        text: 'Take only the medications prescribed by your dentist at the exact dose and schedule indicated. Avoid strenuous exercise or heavy lifting for 24 to 48 hours. Do not stop regular blood-thinning or prescribed daily medicines without consulting your clinician.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'mos-followup',
        heading: 'Scheduled Review',
        text: 'Attend your scheduled follow-up appointment for healing verification and suture review or removal if applicable.',
      },
      {
        key: 'mos-warning',
        heading: 'Emergency and Urgent Warning Signs',
        text: 'Contact your dentist promptly for persistent heavy bleeding, worsening swelling after day 3, fever, pus discharge, severe worsening pain, or prolonged numbness. Seek emergency medical attention immediately for difficulty swallowing, difficulty breathing, or rapidly expanding facial or neck swelling.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Bone Grafting',
    displayName: 'Bone Grafting',
    libraryGroup: 'Extractions & Implants',
    clinicalNote:
      'Standalone dental bone grafting / ridge preservation instructions. Remind patient that a few tiny surface granules in saliva can be normal.',
    isSurgical: true,
    instructions: [
      {
        key: 'bg-only-gauze',
        heading: 'Gentle Bleeding Control',
        text: 'Bite gently on the sterile gauze pad over the surgical area for 30 to 45 minutes if placed by your dentist. Slight pink-tinted saliva is normal during the first 24 hours. Avoid chewing directly on the grafted site and do not probe the area with gauze, your tongue, or fingers.',
      },
      {
        key: 'bg-only-granules',
        heading: 'Tiny Gritty Granules in Saliva',
        text: 'It is normal to occasionally notice a few tiny sand-like or gritty particles in your mouth during the first few days—these are minor excess particles from the surface of the graft. Do not rub, wipe, or try to remove them. Contact the clinic if a large amount of material comes out or the site feels open.',
      },
      {
        key: 'bg-only-membrane',
        heading: 'Protect Stitches and Protective Membrane',
        text: 'Do not pull your lip or cheek outward to inspect the stitches or graft site, as stretching the tissue can loosen sutures and expose the protective membrane. Avoid brushing directly over the surgical wound until cleared by your dentist.',
      },
      {
        key: 'bg-only-suction',
        heading: 'Avoid Spitting, Straws, and Vigorous Rinsing',
        text: 'Do not spit forcefully, drink through straws, or rinse vigorously for the first 48 hours (or longer if advised). Negative suction inside the mouth can disturb the blood clot and healing graft.',
        dedupeTag: 'no_spit_rinse_24h',
      },
      {
        key: 'bg-only-swelling',
        heading: 'Swelling and Cold Compress',
        text: 'Mild to moderate swelling is expected and usually peaks on day 2 to 3. Apply a cloth-wrapped ice pack externally on the cheek for 15 minutes on, 15 minutes off during the first 6 to 8 hours. Keep your head slightly elevated when sleeping for the first two nights.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'bg-only-diet',
        heading: 'Soft Diet and Chewing Precaution',
        text: 'Wait until numbness wears off completely before eating. Stick to cool-to-lukewarm soft foods (curd, dal, soup eaten with a spoon, khichdi, mashed vegetables, oats) for at least 5 to 7 days and chew strictly on the opposite side.',
      },
      {
        key: 'bg-only-hygiene',
        heading: 'Oral Hygiene Around the Graft',
        text: 'Brush remaining teeth gently with a soft toothbrush, staying away from the graft and stitches. Starting 24 to 48 hours post-surgery (as instructed), use gentle lukewarm salt-water or prescribed antimicrobial rinses by tilting your head softly—do not swish forcefully.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'bg-only-smoking',
        heading: 'Strict Avoidance of Tobacco and Alcohol',
        text: 'Smoking, vaping, chewing tobacco, and alcohol severely impair blood supply and significantly increase the risk of bone graft failure. Avoid them completely for at least 7 to 14 days (ideally throughout early healing).',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'bg-only-activity',
        heading: 'Rest and Medications',
        text: 'Avoid heavy lifting, intense workouts, running, and bending over sharply for 48 to 72 hours. Take only the medications prescribed by your dentist at the exact timing indicated.',
        dedupeTag: 'medication_adherence',
      },
      {
        key: 'bg-only-warning',
        heading: 'When to Contact the Clinic',
        text: 'Call the clinic promptly for heavy continuous bleeding, worsening pain or swelling after day 3, foul taste, pus discharge, fever, exposed white membrane, or loose stitches. Seek emergency care immediately for difficulty breathing or swallowing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
  {
    category: 'Sinus Lift',
    displayName: 'Sinus Lift',
    libraryGroup: 'Extractions & Implants',
    clinicalNote:
      'Strict maxillary sinus elevation precautions (direct lateral or indirect crestal). Emphasize open-mouth sneezing and zero nose blowing.',
    isSurgical: true,
    instructions: [
      {
        key: 'sl-only-no-blow',
        heading: 'Do NOT Blow Your Nose',
        text: 'Do not blow your nose at all for at least 2 to 4 weeks (or the exact duration directed by your dentist). Pressure changes inside the sinus can dislodge the lifted sinus membrane and bone graft.',
      },
      {
        key: 'sl-only-sneeze',
        heading: 'Sneeze With Your Mouth Open',
        text: 'Never pinch your nose or stifle a sneeze. If you feel the urge to sneeze, keep your mouth wide open so air pressure escapes harmlessly through the mouth instead of pressing upward against the healing sinus.',
      },
      {
        key: 'sl-only-suction',
        heading: 'No Straws, Spitting, or Negative Pressure',
        text: 'Avoid drinking through straws, forceful spitting, sucking candies, playing wind instruments, inflating balloons, or smoking/vaping for at least 2 weeks. Suction and air pressure directly stress the sinus floor.',
        dedupeTag: 'no_straw_24h',
      },
      {
        key: 'sl-only-nasal-drainage',
        heading: 'Normal Mild Congestion or Pink Drainage',
        text: 'Mild stuffiness or a very small amount of pink-tinted drainage from the nostril on the treated side can happen for a few days. Blot gently with a clean tissue—never sniff forcefully or blow. Do not insert cotton swabs or unprescribed sprays.',
      },
      {
        key: 'sl-only-swelling',
        heading: 'Swelling, Bruising, and Ice Packs',
        text: 'Swelling and mild cheek bruising are common after sinus lift surgery and peak around day 2 to 3. Use a cloth-wrapped ice pack externally for 15 minutes on, 15 minutes off during the first 6 to 8 hours. Sleep with your head elevated on an extra pillow for 2 to 3 nights.',
        dedupeTag: 'cold_compress',
      },
      {
        key: 'sl-only-diet',
        heading: 'Soft, Lukewarm Diet',
        text: 'Wait until numbness clears before eating. Eat soft, smooth, lukewarm foods for 5 to 7 days and chew on the opposite side. Avoid crunchy, sharp, hot, or spicy foods.',
      },
      {
        key: 'sl-only-hygiene',
        heading: 'Gentle Oral Hygiene',
        text: 'Do not brush directly over the surgical stitches until reviewed. Rinse gently only when cleared by your dentist (usually after 24 hours) by tipping your head gently without forceful swishing or spitting.',
        dedupeTag: 'saltwater_rinse_24h',
      },
      {
        key: 'sl-only-smoking',
        heading: 'Avoid Smoking, Tobacco, and Alcohol',
        text: 'Do not smoke, vape, chew tobacco, or drink alcohol for at least 2 weeks—tobacco strongly slows sinus membrane healing and raises infection risk.',
        dedupeTag: 'smoking_avoidance',
      },
      {
        key: 'sl-only-activity',
        heading: 'Avoid Bending, Heavy Lifting, and Air Travel',
        text: 'Avoid bending head-down below waist level, heavy lifting, straining, swimming, scuba diving, or unapproved air travel during early healing as instructed by your dentist.',
        dedupeTag: 'strenuous_activity',
      },
      {
        key: 'sl-only-warning',
        heading: 'Urgent Warning Signs',
        text: 'Contact the clinic immediately if you experience heavy nosebleeds, fluid passing into your nose when drinking, severe escalating sinus/cheek/eye pain, fever, foul drainage, worsening swelling after day 3, or difficulty breathing or swallowing.',
        dedupeTag: 'emergency_warning',
      },
    ],
  },
];
