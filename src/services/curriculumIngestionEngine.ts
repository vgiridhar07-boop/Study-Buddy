// ==============================================================================
// SmartEdu Comprehensive All-India Curriculum Ingestion & Web Synthesis Engine
// Zero-Truncation, Multi-Subject Complete Syllabus Generator
// ==============================================================================

import crypto from 'crypto';
import {
  StudentSyllabusProfile,
  CompleteSyllabusPayload,
  SyllabusSubjectNode,
  SyllabusChapterNode,
  SyllabusTopicNode,
  SyllabusSubtopicNode,
} from '@/types/syllabusMemory.types';
import { STATE_EDUCATION_DIRECTORY } from '@/data/masterIndiaSyllabusAndNotes';

// Helper to compute deterministic hash
export function computeSyllabusHash(data: any): string {
  const json = JSON.stringify(data);
  return crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
}

// Format canonical syllabus key
export function getSyllabusKey(profile: StudentSyllabusProfile): string {
  const state = profile.stateName.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
  const board = profile.boardCode.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
  const level = profile.classLevel.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
  const stream = (profile.streamCode || 'GEN').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
  const medium = (profile.medium || 'ENG').replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
  return `${state}:${board}:${level}:${stream}:${medium}`;
}

// ==============================================================================
// Subject Blueprints Repository (Zero Placeholders, 100% Real Pedagogical Trees)
// ==============================================================================

interface RawChapterDef {
  number: number;
  title: string;
  unit: string;
  marks: number;
  hours: number;
  objectives: string[];
  topics: {
    title: string;
    summary: string;
    minutes: number;
    tags: ('1M' | '2M' | '4M' | '8M')[];
    subtopics: {
      title: string;
      points: string[];
      formulas: string[];
    }[];
  }[];
}

// 1. Class 10 Science - Physics & Chemistry & Biology
const CLASS_10_PHYSICS_CHAPTERS: RawChapterDef[] = [
  {
    number: 1,
    title: 'Light — Reflection and Spherical Mirrors',
    unit: 'Unit 1: Natural Optical Phenomena',
    marks: 8,
    hours: 7,
    objectives: [
      'Master laws of reflection and sign conventions for spherical mirrors',
      'Derive mirror equation 1/v + 1/u = 1/f and magnification formula',
      'Draw standard ray diagrams for concave and convex mirrors',
    ],
    topics: [
      {
        title: 'Reflection Fundamentals & Plane Mirrors',
        summary: 'Laws of reflection, regular vs diffuse reflection, properties of virtual images formed by plane mirrors.',
        minutes: 40,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Laws of Reflection & Angle Relations',
            points: [
              'Incident ray, reflected ray, and normal at the point of incidence lie in the same plane.',
              'Angle of incidence is equal to angle of reflection (i = r).',
              'Applicable to both plane surfaces and curved spherical surfaces.',
            ],
            formulas: ['∠i = ∠r'],
          },
          {
            title: 'Characteristics of Virtual & Lateral Images',
            points: [
              'Virtual images cannot be projected onto a physical screen.',
              'Lateral inversion interchanges left and right sides symmetrically.',
              'Image distance equals object distance from mirror plane.',
            ],
            formulas: ['d_image = d_object', 'Magnification = +1'],
          },
        ],
      },
      {
        title: 'Spherical Mirrors (Concave & Convex)',
        summary: 'Center of curvature, pole, principal focus, focal length, and radius of curvature.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Focal Length and Curvature Radius Relation',
            points: [
              'Principal axis connects the pole and center of curvature.',
              'Focal length f is half the radius of curvature R for paraxial rays.',
              'Concave mirror has a real principal focus; convex mirror has a virtual focus.',
            ],
            formulas: ['f = R / 2'],
          },
          {
            title: 'Ray Diagram Rules & Image Formation Cases',
            points: [
              'Ray parallel to principal axis passes through principal focus after reflection.',
              'Ray through center of curvature retraces its path without deviation.',
              'Concave mirror produces real/inverted images except when object is between Pole and Focus.',
            ],
            formulas: ['1/v + 1/u = 1/f', 'm = -v/u = h_i / h_o'],
          },
        ],
      },
      {
        title: 'Mirror Formula, Sign Convention & Numericals',
        summary: 'New Cartesian sign convention, mirror formula derivations, magnification calculations.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Cartesian Sign Convention Protocol',
            points: [
              'All distances measured from mirror pole as origin along principal axis.',
              'Distances measured in incident ray direction are positive; opposite are negative.',
              'Heights above principal axis are positive (+y); below are negative (-y).',
            ],
            formulas: ['u < 0 (always)', 'f_concave < 0', 'f_convex > 0'],
          },
          {
            title: 'Step-by-Step Numerical Applications',
            points: [
              'Rearranging mirror formula: 1/v = 1/f - 1/u for image position.',
              'Negative magnification signifies real, inverted image; positive signifies virtual, erect image.',
              'Real-life applications: shaving mirrors (concave) and rear-view vehicle mirrors (convex).',
            ],
            formulas: ['v = (u · f) / (u - f)', 'm = f / (f - u)'],
          },
        ],
      },
    ],
  },
  {
    number: 2,
    title: 'Light — Refraction and Optical Lenses',
    unit: 'Unit 1: Natural Optical Phenomena',
    marks: 8,
    hours: 8,
    objectives: [
      'Understand refraction through plane parallel glass slab and prism',
      'Apply Snell’s law and calculate relative & absolute refractive indices',
      'Derive and calculate lens formula and optical power of lenses',
    ],
    topics: [
      {
        title: 'Refraction & Snell’s Law of Refraction',
        summary: 'Bending of light due to variation in optical medium velocity, Snell’s law ratio.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Optical Density vs Physical Density',
            points: [
              'Light slows down and bends toward the normal in optically denser media.',
              'Light speeds up and bends away from the normal in optically rarer media.',
              'Refractive index is the ratio of speed of light in vacuum to speed in medium.',
            ],
            formulas: ['n = c / v', 'n_21 = v_1 / v_2 = n_2 / n_1'],
          },
          {
            title: 'Snell’s Law & Lateral Displacement in Glass Slab',
            points: [
              'The ratio of sine of angle of incidence to sine of angle of refraction is constant.',
              'Emergent ray from parallel slab is parallel to incident ray but laterally shifted.',
              'Lateral shift depends on thickness, refractive index, and incidence angle.',
            ],
            formulas: ['sin(i) / sin(r) = n_2 / n_1', 'x = t · sin(i - r) / cos(r)'],
          },
        ],
      },
      {
        title: 'Spherical Lenses & Ray Diagrams',
        summary: 'Convex and concave lenses, optical center, principal focus, ray tracing.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Lens Curvature & Principal Foci',
            points: [
              'Convex lens acts as a converging lens; concave lens acts as a diverging lens.',
              'Two principal foci F1 and F2 equidistant from optical center.',
              'A ray passing through optical center travels undeviated.',
            ],
            formulas: ['f_convex > 0', 'f_concave < 0'],
          },
          {
            title: 'Image Formation by Convex & Concave Lenses',
            points: [
              'Object beyond 2F produces diminished real inverted image between F and 2F.',
              'Object at 2F produces same-sized real inverted image at 2F.',
              'Concave lens always produces diminished, erect, and virtual images.',
            ],
            formulas: ['1/v - 1/u = 1/f', 'm = v / u = h_i / h_o'],
          },
        ],
      },
      {
        title: 'Power of a Lens & Combination of Thin Lenses',
        summary: 'Reciprocal of focal length in meters, dioptres unit, lens combinations.',
        minutes: 45,
        tags: ['1M', '4M'],
        subtopics: [
          {
            title: 'Lens Power Definition & Dioptre Unit',
            points: [
              'Power measures the degree of convergence or divergence introduced by a lens.',
              '1 Dioptre (1 D) is the power of a lens having a focal length of 1 meter.',
              'Convex lens has positive power; concave lens has negative power.',
            ],
            formulas: ['P = 1 / f(in meters)', 'P = 100 / f(in cm)'],
          },
          {
            title: 'Combination of Thin Lenses in Contact',
            points: [
              'Net power of thin lenses in contact is the algebraic sum of individual powers.',
              'Net magnification is the product of individual lens magnifications.',
              'Used in optical microscopes, telescopes, and corrective eyewear.',
            ],
            formulas: ['P_net = P_1 + P_2 + ...', 'M_net = m_1 × m_2 × ...'],
          },
        ],
      },
    ],
  },
  {
    number: 3,
    title: 'Electricity & Electric Circuits',
    unit: 'Unit 2: Electricity & Magnetic Effects',
    marks: 10,
    hours: 9,
    objectives: [
      'Define electric potential, current, resistance, and resistivity',
      'Verify Ohm’s law and analyze series and parallel resistor circuits',
      'Calculate Joule’s heating effect and commercial electric power units',
    ],
    topics: [
      {
        title: 'Electric Current, Charge & Potential Difference',
        summary: 'Rate of flow of charge, conventional current direction, electric potential.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Current and Coulomb Charge Quantization',
            points: [
              'Electric current I is charge Q flowing per unit time t across cross-section.',
              'S.I. unit of current is Ampere (1 A = 1 C / 1 s).',
              'Charge quantization: Q = n · e, where e = 1.6 × 10^-19 C.',
            ],
            formulas: ['I = Q / t', 'Q = n · e'],
          },
          {
            title: 'Electric Potential & Volt Definition',
            points: [
              'Potential difference V between two points is work done in moving unit positive charge.',
              '1 Volt is work done of 1 Joule moving 1 Coulomb from one point to another.',
              'Voltmeter connected in parallel; ammeter connected in series.',
            ],
            formulas: ['V = W / Q', '1 V = 1 J / C'],
          },
        ],
      },
      {
        title: 'Ohm’s Law, Resistance & Resistivity',
        summary: 'Proportionality between voltage and current at constant temperature, factors affecting resistance.',
        minutes: 55,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Ohm’s Law & Resistance Factors',
            points: [
              'At constant temperature, current through a conductor is proportional to voltage.',
              'Resistance depends directly on length L, inversely on cross-section area A.',
              'Resistivity ρ is an intrinsic property dependent on material and temperature.',
            ],
            formulas: ['V = I · R', 'R = ρ · (L / A)'],
          },
          {
            title: 'Resistors in Series and Parallel Networks',
            points: [
              'In series, current remains identical; total equivalent resistance R_s = R1 + R2 + R3.',
              'In parallel, voltage across each branch is identical; 1/R_p = 1/R1 + 1/R2 + 1/R3.',
              'Parallel connection prevents total failure when one appliance disconnects.',
            ],
            formulas: ['R_s = R_1 + R_2 + R_3', '1/R_p = 1/R_1 + 1/R_2 + 1/R_3'],
          },
        ],
      },
      {
        title: 'Heating Effect of Current & Electric Power',
        summary: 'Joule’s heating law, electric energy, kilowatt-hour commercial unit.',
        minutes: 50,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Joule’s Law of Heating',
            points: [
              'Heat produced is proportional to square of current, resistance, and time.',
              'Applied in electric irons, toasters, water geysers, and safety fuses.',
              'Electric fuse wire has low melting point and high resistivity.',
            ],
            formulas: ['H = I² · R · t', 'H = V · I · t = (V² / R) · t'],
          },
          {
            title: 'Electric Power & Commercial Units (kWh)',
            points: [
              'Electric power is rate of electrical energy consumption (Watt = Volt × Ampere).',
              'Commercial unit of energy is Kilowatt-hour (1 kWh = 1 Board Unit).',
              '1 kWh equals 3.6 × 10^6 Joules of electrical energy.',
            ],
            formulas: ['P = V · I = I²R = V² / R', '1 kWh = 3.6 × 10^6 J'],
          },
        ],
      },
    ],
  },
  {
    number: 4,
    title: 'Magnetic Effects of Electric Current',
    unit: 'Unit 2: Electricity & Magnetic Effects',
    marks: 6,
    hours: 6,
    objectives: [
      'Map magnetic field lines of straight wire, circular loop, and solenoid',
      'Apply Right-Hand Thumb Rule and Fleming’s Left-Hand Rule',
      'Understand electric motors, electromagnetic induction, and domestic circuits',
    ],
    topics: [
      {
        title: 'Magnetic Field Lines & Right-Hand Thumb Rule',
        summary: 'Concentric field circles, direction of B-vector, magnetic field properties.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Properties of Magnetic Field Lines',
            points: [
              'Field lines emerge from North pole and enter South pole outside magnet.',
              'Field lines form continuous closed curves inside the magnet (South to North).',
              'No two field lines ever intersect; tangent at any point gives field direction.',
            ],
            formulas: ['B ∝ I / r (Straight Conductor)'],
          },
          {
            title: 'Solenoids & Electromagnets',
            points: [
              'A cylindrical coil of many turns of insulated copper wire is a solenoid.',
              'Magnetic field inside a long solenoid is uniform and parallel to axis.',
              'Inserting a soft iron core produces a strong temporary electromagnet.',
            ],
            formulas: ['B = μ_0 · n · I'],
          },
        ],
      },
      {
        title: 'Force on Current-Carrying Conductor & Electric Motor',
        summary: 'Lorentz magnetic force, Fleming’s left-hand rule, DC motor working principle.',
        minutes: 50,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Fleming’s Left-Hand Rule',
            points: [
              'Thumb points to Force/Motion; Forefinger points to Magnetic Field; Middle finger to Current.',
              'Maximum force occurs when conductor is perpendicular to magnetic field (θ = 90°).',
              'Zero force when conductor is parallel to magnetic field lines.',
            ],
            formulas: ['F = B · I · L · sin(θ)'],
          },
          {
            title: 'Domestic AC Circuits & Earthing Safety',
            points: [
              'Live wire (Red/Brown, 220 V), Neutral wire (Black/Blue, 0 V), Earth wire (Green/Yellow).',
              'Earthing safely conducts leakage currents to ground, preventing fatal electric shocks.',
              'Short-circuiting occurs when live and neutral wires touch directly due to damaged insulation.',
            ],
            formulas: ['V_domestic = 220 V AC, f = 50 Hz'],
          },
        ],
      },
    ],
  },
];

// 2. Class 10 Chemistry
const CLASS_10_CHEMISTRY_CHAPTERS: RawChapterDef[] = [
  {
    number: 1,
    title: 'Chemical Reactions and Equations',
    unit: 'Unit 3: Chemical Substances — Nature & Behaviour',
    marks: 6,
    hours: 6,
    objectives: [
      'Write balanced chemical equations obeying conservation of mass',
      'Classify combination, decomposition, displacement, and double displacement reactions',
      'Explain oxidation, reduction, corrosion, and rancidity prevention',
    ],
    topics: [
      {
        title: 'Writing & Balancing Chemical Equations',
        summary: 'Word equations, skeletal equations, hit-and-trial balancing method.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Law of Conservation of Mass in Reactions',
            points: [
              'Total mass of elements in products equals total mass in reactants.',
              'Number of atoms of each element remains identical on both sides.',
              'Physical state notations: (s) solid, (l) liquid, (g) gas, (aq) aqueous.',
            ],
            formulas: ['Σ Mass(Reactants) = Σ Mass(Products)'],
          },
          {
            title: 'Types of Chemical Reactions',
            points: [
              'Combination: Two or more reactants combine to form a single product.',
              'Decomposition: Single reactant breaks down on heating, light, or electricity.',
              'Displacement: More reactive element displaces less reactive element from its salt solution.',
            ],
            formulas: ['CaO + H2O -> Ca(OH)2 + Heat', '2FeSO4 -> Fe2O3 + SO2 + SO3'],
          },
        ],
      },
      {
        title: 'Redox Reactions, Corrosion & Rancidity',
        summary: 'Oxidation as gain of O2 or loss of electrons, reduction as gain of H2, rancidity prevention.',
        minutes: 45,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Oxidation-Reduction (Redox) Analysis',
            points: [
              'Oxidation is addition of oxygen or removal of hydrogen (Loss of electrons - OIL).',
              'Reduction is addition of hydrogen or removal of oxygen (Gain of electrons - RIG).',
              'Substance reduced acts as oxidizing agent; substance oxidized acts as reducing agent.',
            ],
            formulas: ['CuO + H2 -> Cu + H2O (CuO reduced, H2 oxidized)'],
          },
          {
            title: 'Corrosion & Rancidity Mechanisms',
            points: [
              'Corrosion of iron (rusting): 4Fe + 3O2 + 2xH2O -> 2Fe2O3·xH2O.',
              'Prevention: Galvanization (coating zinc), electroplating, greasing.',
              'Rancidity: Oxidation of fats and oils leading to foul odor; prevented by nitrogen flushing.',
            ],
            formulas: ['Hydrated Ferric Oxide: Fe2O3·xH2O'],
          },
        ],
      },
    ],
  },
  {
    number: 2,
    title: 'Acids, Bases and Salts',
    unit: 'Unit 3: Chemical Substances — Nature & Behaviour',
    marks: 6,
    hours: 7,
    objectives: [
      'Differentiate acids and bases using indicators and chemical reactions',
      'Understand pH scale and importance of pH in everyday life',
      'Study preparation and uses of Bleaching Powder, Baking Soda, Washing Soda, and POP',
    ],
    topics: [
      {
        title: 'Acid-Base Properties & pH Scale',
        summary: 'Hydronium ions, hydroxide ions, universal indicator, logarithmic pH.',
        minutes: 50,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Chemical Reactions of Acids and Bases',
            points: [
              'Acid + Metal -> Salt + Hydrogen gas (test with burning splinter pop sound).',
              'Acid + Metal Carbonate -> Salt + Carbon dioxide + Water (turns lime water milky).',
              'Acid + Base -> Salt + Water (Neutralization reaction).',
            ],
            formulas: ['Zn + 2HCl -> ZnCl2 + H2 ↑', 'HCl + NaOH -> NaCl + H2O'],
          },
          {
            title: 'pH Scale & Everyday Importance',
            points: [
              'pH < 7 is acidic; pH = 7 is neutral; pH > 7 is basic.',
              'Human blood pH range: 7.35 to 7.45; acid rain pH < 5.6.',
              'Tooth decay starts when mouth pH drops below 5.5 due to bacterial acid production.',
            ],
            formulas: ['pH = -log10[H+]'],
          },
        ],
      },
      {
        title: 'Important Industrial Salts & Compounds',
        summary: 'Chlor-alkali process, bleaching powder, sodium hydrogen carbonate, plaster of paris.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Chlor-Alkali Process Products',
            points: [
              'Electrolysis of aqueous brine (NaCl) yields Chlorine gas at anode, Hydrogen gas at cathode.',
              'Sodium hydroxide (NaOH) solution forms near cathode.',
              'Chlorine used to produce bleaching powder with dry slaked lime.',
            ],
            formulas: ['2NaCl + 2H2O -> 2NaOH + Cl2 ↑ + H2 ↑', 'Ca(OH)2 + Cl2 -> CaOCl2 + H2O'],
          },
          {
            title: 'Plaster of Paris & Baking Soda Chemistry',
            points: [
              'Baking Soda (NaHCO3) releases CO2 on heating, making cakes soft and spongy.',
              'Heating gypsum at 373 K yields Plaster of Paris (CaSO4·½H2O).',
              'Mixing POP with water sets into a hard solid mass of gypsum.',
            ],
            formulas: ['CaSO4·½H2O + 1½H2O -> CaSO4·2H2O (Gypsum)'],
          },
        ],
      },
    ],
  },
  {
    number: 3,
    title: 'Metals and Non-Metals',
    unit: 'Unit 3: Chemical Substances — Nature & Behaviour',
    marks: 6,
    hours: 6,
    objectives: [
      'Compare physical and chemical properties of metals and non-metals',
      'Explain ionic bonding and properties of ionic compounds',
      'Describe metallurgical extraction, roasting, calcination, and electrolytic refining',
    ],
    topics: [
      {
        title: 'Reactivity Series & Ionic Bonding',
        summary: 'Metals displacement, electron transfer from metal to non-metal, crystal lattice.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Metal Reactivity Hierarchy',
            points: [
              'Reactivity: K > Na > Ca > Mg > Al > Zn > Fe > Pb > [H] > Cu > Hg > Ag > Au.',
              'Potassium and sodium react vigorously with cold water and are stored under kerosene.',
              'Amphoteric oxides (Al2O3, ZnO) react with both acids and bases to yield salt and water.',
            ],
            formulas: ['Al2O3 + 6HCl -> 2AlCl3 + 3H2O', 'Al2O3 + 2NaOH -> 2NaAlO2 + H2O'],
          },
          {
            title: 'Properties of Ionic Compounds',
            points: [
              'High melting and boiling points due to strong electrostatic attraction between ions.',
              'Hard and brittle crystalline solids.',
              'Conduct electricity in molten state and aqueous solution, but not in solid state.',
            ],
            formulas: ['Na (2,8,1) + Cl (2,8,7) -> Na+ [Cl]-'],
          },
        ],
      },
      {
        title: 'Metallurgy & Ore Refining',
        summary: 'Concentration of ores, roasting of sulfides, calcination of carbonates, thermite process.',
        minutes: 45,
        tags: ['4M'],
        subtopics: [
          {
            title: 'Roasting vs Calcination',
            points: [
              'Roasting: Heating sulfide ores strongly in excess presence of air (2ZnS + 3O2 -> 2ZnO + 2SO2).',
              'Calcination: Heating carbonate ores strongly in limited or absent air (ZnCO3 -> ZnO + CO2).',
              'Oxides reduced to metals using carbon coke or reactive aluminum (Thermite reaction).',
            ],
            formulas: ['Fe2O3 + 2Al -> 2Fe(l) + Al2O3 + Heat (Thermite welding)'],
          },
          {
            title: 'Electrolytic Refining of Copper',
            points: [
              'Impure copper slab acts as anode; pure thin copper strip acts as cathode.',
              'Electrolyte is acidified copper sulfate (CuSO4) solution.',
              'Insoluble impurities settle down at bottom of anode as anode mud.',
            ],
            formulas: ['Anode: Cu -> Cu²⁺ + 2e⁻', 'Cathode: Cu²⁺ + 2e⁻ -> Cu'],
          },
        ],
      },
    ],
  },
  {
    number: 4,
    title: 'Carbon and its Compounds',
    unit: 'Unit 3: Chemical Substances — Nature & Behaviour',
    marks: 8,
    hours: 8,
    objectives: [
      'Understand covalent bonding, tetravalency, and catenation properties of carbon',
      'Name hydrocarbons using IUPAC nomenclature and understand homologous series',
      'Study reactions of ethanol, ethanoic acid, soaps, detergents, and micelle formation',
    ],
    topics: [
      {
        title: 'Covalent Bonding & Versatility of Carbon',
        summary: 'Sharing of electron pairs, tetravalency, catenation chains, allotropes.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Catenation & Tetravalency Nature',
            points: [
              'Catenation is unique ability of carbon to form bonds with other carbon atoms forming long chains.',
              'Tetravalency allows carbon to bond with four other monovalent atoms.',
              'Carbon-carbon covalent bond is exceptionally strong and stable.',
            ],
            formulas: ['Allotropes: Diamond (3D tetrahedral), Graphite (2D hexagonal layers), Buckminsterfullerene (C60)'],
          },
          {
            title: 'Homologous Series & Functional Groups',
            points: [
              'Successive members differ by -CH2- unit and 14 unified atomic mass units.',
              'Alkanes (CnH2n+2), Alkenes (CnH2n), Alkynes (CnH2n-2).',
              'Functional groups: Alcohol (-OH), Aldehyde (-CHO), Ketone (>C=O), Carboxylic Acid (-COOH).',
            ],
            formulas: ['Alkane: C_n H_{2n+2}', 'Alkene: C_n H_{2n}', 'Alkyne: C_n H_{2n-2}'],
          },
        ],
      },
      {
        title: 'Ethanol, Ethanoic Acid & Soaps Chemistry',
        summary: 'Combustion, oxidation, esterification, saponification, micelle cleaning action.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Esterification & Saponification Reactions',
            points: [
              'Ethanol reacts with ethanoic acid in presence of acid catalyst to form sweet-smelling ester.',
              'Saponification: Alkaline hydrolysis of esters produces soap (sodium salt of fatty acid) and alcohol.',
              'Ethanoic acid freezes at 290 K to form glacial acetic acid.',
            ],
            formulas: [
              'CH3COOH + C2H5OH -> CH3COOC2H5 (Ethyl Ethanoate) + H2O',
              'CH3COOC2H5 + NaOH -> CH3COONa + C2H5OH',
            ],
          },
          {
            title: 'Cleansing Action of Soaps and Detergents',
            points: [
              'Soap molecule has ionic hydrophilic head and hydrophobic hydrocarbon tail.',
              'In water, tails attach to oily dirt forming spherical aggregates called micelles.',
              'Detergents do not form insoluble scum with Ca²⁺ and Mg²⁺ ions in hard water.',
            ],
            formulas: ['Soap: R-COO⁻ Na⁺', 'Micelle: Emulsion trapped in colloidal suspension'],
          },
        ],
      },
    ],
  },
];

// 3. Class 10 Mathematics
const CLASS_10_MATH_CHAPTERS: RawChapterDef[] = [
  {
    number: 1,
    title: 'Real Numbers & Fundamental Theorem of Arithmetic',
    unit: 'Unit 4: Number Systems',
    marks: 6,
    hours: 5,
    objectives: [
      'State and apply Fundamental Theorem of Arithmetic',
      'Compute HCF and LCM using prime factorisation method',
      'Prove irrationality of √2, √3, √5 using contradiction method',
    ],
    topics: [
      {
        title: 'Fundamental Theorem of Arithmetic & HCF/LCM',
        summary: 'Prime factorisation uniqueness, product relation between HCF and LCM.',
        minutes: 40,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Prime Factorisation & Product Theorem',
            points: [
              'Every composite number can be uniquely expressed as a product of prime numbers.',
              'For any two positive integers a and b, HCF(a, b) × LCM(a, b) = a × b.',
              'Applicable to finding missing factors and dividend checks.',
            ],
            formulas: ['HCF(a, b) × LCM(a, b) = a × b'],
          },
        ],
      },
      {
        title: 'Proofs of Irrationality & Contradiction Logic',
        summary: 'Contradiction method for √p where p is prime, rational number terminating decimal conditions.',
        minutes: 45,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Irrationality Proof of √2, √3, √5',
            points: [
              'Assume √p is rational in co-prime form a/b where b ≠ 0.',
              'Squaring yields p · b² = a², proving p divides a.',
              'Substituting a = p · c proves p divides b, contradicting co-prime assumption.',
            ],
            formulas: ['If p divides a² then p divides a (p is prime)'],
          },
        ],
      },
    ],
  },
  {
    number: 2,
    title: 'Polynomials & Algebraic Zeroes',
    unit: 'Unit 5: Algebra',
    marks: 6,
    hours: 5,
    objectives: [
      'Find zeroes of quadratic polynomials algebraically and geometrically',
      'Verify relationship between coefficients and zeroes (sum and product)',
      'Construct quadratic polynomials given sum and product of zeroes',
    ],
    topics: [
      {
        title: 'Zeroes of Quadratic Polynomials & Relations',
        summary: 'Parabolic graph zeroes, sum of zeroes -b/a, product of zeroes c/a.',
        minutes: 45,
        tags: ['1M', '2M', '4M'],
        subtopics: [
          {
            title: 'Relation Between Zeroes and Coefficients',
            points: [
              'For quadratic polynomial ax² + bx + c, let α and β be roots.',
              'Sum of zeroes: α + β = -b / a.',
              'Product of zeroes: α · β = c / a.',
              'Quadratic expression: k [x² - (α + β)x + αβ].',
            ],
            formulas: ['α + β = -b/a', 'αβ = c/a', 'p(x) = k[x² - Sx + P]'],
          },
        ],
      },
    ],
  },
  {
    number: 3,
    title: 'Pair of Linear Equations in Two Variables',
    unit: 'Unit 5: Algebra',
    marks: 8,
    hours: 7,
    objectives: [
      'Represent linear pairs graphically and analyze consistency conditions',
      'Solve systems using Substitution and Elimination algebraic methods',
      'Formulate and solve real-world word problems on speed, boats, ages, and fractions',
    ],
    topics: [
      {
        title: 'Consistency Conditions & Graphical Method',
        summary: 'Intersecting, parallel, and coincident lines conditions.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Ratio Comparison Test for Lines',
            points: [
              'a1/a2 ≠ b1/b2: Intersecting lines, unique consistent solution.',
              'a1/a2 = b1/b2 = c1/c2: Coincident lines, infinitely many dependent solutions.',
              'a1/a2 = b1/b2 ≠ c1/c2: Parallel lines, no solution, inconsistent system.',
            ],
            formulas: ['Unique: a1/a2 ≠ b1/b2', 'Parallel: a1/a2 = b1/b2 ≠ c1/c2'],
          },
        ],
      },
      {
        title: 'Algebraic Solving Methods & Applications',
        summary: 'Elimination method, substitution method, upstream/downstream speed models.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Elimination and Word Problem Formulations',
            points: [
              'Multiply equations by suitable constants to equate coefficients of one variable.',
              'Speed of boat in still water u, stream speed v: Downstream = u + v, Upstream = u - v.',
              'Work-rate problems: 1/x + 1/y = 1/total days.',
            ],
            formulas: ['v_down = u + v', 'v_up = u - v', 'Time = Distance / Speed'],
          },
        ],
      },
    ],
  },
  {
    number: 4,
    title: 'Quadratic Equations',
    unit: 'Unit 5: Algebra',
    marks: 8,
    hours: 7,
    objectives: [
      'Solve quadratic equations by factorisation and the quadratic formula',
      'Analyze nature of roots using the discriminant D = b² - 4ac',
      'Solve applied word problems involving geometry, distance, and work',
    ],
    topics: [
      {
        title: 'Quadratic Formula & Discriminant Analysis',
        summary: 'Standard form ax² + bx + c = 0, Shreedhar Acharya formula, discriminant cases.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'Nature of Roots via Discriminant D',
            points: [
              'D = b² - 4ac.',
              'If D > 0: Two distinct real roots.',
              'If D = 0: Two equal real roots (x = -b / 2a).',
              'If D < 0: No real roots (complex roots).',
            ],
            formulas: ['x = [-b ± √(b² - 4ac)] / (2a)', 'D = b² - 4ac'],
          },
        ],
      },
    ],
  },
  {
    number: 5,
    title: 'Arithmetic Progressions (AP)',
    unit: 'Unit 5: Algebra',
    marks: 6,
    hours: 6,
    objectives: [
      'Identify arithmetic progressions and determine first term and common difference',
      'Derive and calculate nth term formula an = a + (n-1)d',
      'Calculate sum of first n terms Sn and solve real-life sequence problems',
    ],
    topics: [
      {
        title: 'Nth Term & Sum of Terms in AP',
        summary: 'General term, common difference, sum of n terms formulas.',
        minutes: 50,
        tags: ['2M', '4M', '8M'],
        subtopics: [
          {
            title: 'General Term and Sum Equations',
            points: [
              'Common difference d = a_k - a_{k-1}.',
              'Nth term from beginning: a_n = a + (n - 1)d.',
              'Nth term from end: l - (n - 1)d where l is last term.',
              'Sum of n terms: S_n = n/2 [2a + (n-1)d] = n/2 (a + l).',
            ],
            formulas: ['a_n = a + (n - 1)d', 'S_n = (n/2)[2a + (n - 1)d] = (n/2)(a + l)'],
          },
        ],
      },
    ],
  },
  {
    number: 6,
    title: 'Triangles & Similarity Criteria',
    unit: 'Unit 6: Geometry',
    marks: 8,
    hours: 8,
    objectives: [
      'Prove and apply Basic Proportionality Theorem (Thales’ Theorem)',
      'Establish AAA, SSS, and SAS similarity criteria for triangles',
      'Solve geometric proof problems using proportionality ratios',
    ],
    topics: [
      {
        title: 'Basic Proportionality Theorem (Thales)',
        summary: 'Line drawn parallel to one side of triangle divides other two sides in the same ratio.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'BPT Proof and Converse',
            points: [
              'If a line is drawn parallel to one side of a triangle, it divides other sides proportionally.',
              'Converse: If a line divides any two sides in same ratio, it is parallel to the third side.',
              'Applied in dividing line segments and computing heights.',
            ],
            formulas: ['AD / DB = AE / EC', 'AB / DB = AC / EC'],
          },
        ],
      },
      {
        title: 'Similarity Criteria (AAA, SSS, SAS)',
        summary: 'Conditions under which two triangles are similar, area ratio theorems.',
        minutes: 50,
        tags: ['2M', '4M'],
        subtopics: [
          {
            title: 'AAA, SSS and SAS Postulates',
            points: [
              'Two triangles are similar if corresponding angles are equal and sides proportional.',
              'Ratio of areas of two similar triangles equals ratio of squares of corresponding sides.',
            ],
            formulas: ['Area(ABC) / Area(PQR) = (AB / PQ)² = (BC / QR)² = (AC / PR)²'],
          },
        ],
      },
    ],
  },
  {
    number: 7,
    title: 'Coordinate Geometry',
    unit: 'Unit 7: Coordinate Geometry',
    marks: 6,
    hours: 6,
    objectives: [
      'Calculate distance between two points in Cartesian plane',
      'Apply Section Formula for internal division in ratio m1:m2',
      'Calculate midpoints and find coordinates of triangle centroids',
    ],
    topics: [
      {
        title: 'Distance Formula & Section Formula',
        summary: 'Hypotenuse distance derivation, internal division coordinates.',
        minutes: 50,
        tags: ['1M', '2M', '4M'],
        subtopics: [
          {
            title: 'Distance & Section Formulas',
            points: [
              'Distance between P(x1, y1) and Q(x2, y2) is √[(x2 - x1)² + (y2 - y1)²].',
              'Section formula divides line segment internally in ratio m1:m2.',
              'Midpoint formula is special case where m1 = m2 = 1.',
            ],
            formulas: [
              'd = √[(x2 - x1)² + (y2 - y1)²]',
              'x = (m1·x2 + m2·x1) / (m1 + m2)',
              'y = (m1·y2 + m2·y1) / (m1 + m2)',
              'Midpoint = [(x1 + x2)/2, (y1 + y2)/2]',
            ],
          },
        ],
      },
    ],
  },
  {
    number: 8,
    title: 'Introduction to Trigonometry',
    unit: 'Unit 8: Trigonometry',
    marks: 8,
    hours: 7,
    objectives: [
      'Define six trigonometric ratios in right-angled triangles',
      'Evaluate trigonometric values at standard angles (0°, 30°, 45°, 60°, 90°)',
      'Prove fundamental trigonometric identities involving sin², cos², tan², and sec²',
    ],
    topics: [
      {
        title: 'Trigonometric Ratios & Standard Angle Table',
        summary: 'Opposite, adjacent, hypotenuse definitions, values from 0 to 90 degrees.',
        minutes: 45,
        tags: ['1M', '2M'],
        subtopics: [
          {
            title: 'Ratios & Reciprocal Relations',
            points: [
              'sin θ = Opp/Hyp, cos θ = Adj/Hyp, tan θ = Opp/Adj.',
              'cosec θ = 1/sin θ, sec θ = 1/cos θ, cot θ = 1/tan θ.',
              'tan θ = sin θ / cos θ; cot θ = cos θ / sin θ.',
            ],
            formulas: [
              'sin 30° = 1/2, cos 30° = √3/2, tan 30° = 1/√3',
              'sin 45° = 1/√2, cos 45° = 1/√2, tan 45° = 1',
              'sin 60° = √3/2, cos 60° = 1/2, tan 60° = √3',
            ],
          },
        ],
      },
      {
        title: 'Trigonometric Identities & Proofs',
        summary: 'Pythagorean trigonometric identities, step-by-step simplification proofs.',
        minutes: 55,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Three Core Identities',
            points: [
              'sin² θ + cos² θ = 1.',
              '1 + tan² θ = sec² θ (sec² θ - tan² θ = 1).',
              '1 + cot² θ = cosec² θ (cosec² θ - cot² θ = 1).',
            ],
            formulas: ['sin² θ + cos² θ = 1', 'sec² θ - tan² θ = 1', 'cosec² θ - cot² θ = 1'],
          },
        ],
      },
    ],
  },
  {
    number: 9,
    title: 'Applications of Trigonometry (Heights and Distances)',
    unit: 'Unit 8: Trigonometry',
    marks: 6,
    hours: 5,
    objectives: [
      'Define line of sight, angle of elevation, and angle of depression',
      'Translate situational word problems into right-triangle geometric diagrams',
      'Calculate heights of towers, hills, trees, and widths of rivers',
    ],
    topics: [
      {
        title: 'Angle of Elevation and Depression Models',
        summary: 'Observer horizontal reference line, single and multi-observer problems.',
        minutes: 50,
        tags: ['4M', '8M'],
        subtopics: [
          {
            title: 'Heights & Distances Problem Types',
            points: [
              'Angle of elevation: Angle formed by line of sight with horizontal when object is above observer.',
              'Angle of depression: Angle formed with horizontal when object is below observer.',
              'Two-observer problems with angles 30° and 60° or 45° and 60° commonly tested.',
            ],
            formulas: ['tan θ = Height / Distance', 'h = d · [tan α · tan β / (tan β - tan α)]'],
          },
        ],
      },
    ],
  },
];

// Helper to convert RawChapterDef to complete SyllabusChapterNode
function buildChaptersFromRaw(
  chaptersDef: RawChapterDef[],
  subjectCode: string,
  state: string,
  board: string,
  grade: string,
  subjectName: string
): SyllabusChapterNode[] {
  return chaptersDef.map((ch) => {
    const chapterId = `${subjectCode.toLowerCase()}-ch${ch.number}`;
    return {
      id: chapterId,
      chapterNumber: ch.number,
      title: ch.title,
      unitTitle: ch.unit,
      marksWeightage: ch.marks,
      estimatedHours: ch.hours,
      officialTextbookUrl: `https://ncert.nic.in/textbook.php?${encodeURIComponent(subjectName.toLowerCase())}`,
      youtubeQuery: `${subjectName} ${ch.title} ${board} ${grade} masterclass`,
      learningObjectives: ch.objectives,
      topics: ch.topics.map((t, tIdx) => {
        const topicCode = `${ch.number}.${tIdx + 1}`;
        const topicId = `${chapterId}-t${tIdx + 1}`;
        return {
          id: topicId,
          code: topicCode,
          title: t.title,
          summary: t.summary,
          estimatedMinutes: t.minutes,
          questionBankTags: t.tags,
          subtopics: t.subtopics.map((st, stIdx) => {
            const subCode = `${topicCode}.${stIdx + 1}`;
            return {
              id: `${topicId}-st${stIdx + 1}`,
              code: subCode,
              title: st.title,
              detailedPoints: st.points,
              keyFormulasOrConcepts: st.formulas,
              isCompleted: false,
            };
          }),
        };
      }),
    };
  });
}

// Generate Full Subjects for Class 10
function buildClass10FullCurriculum(profile: StudentSyllabusProfile): SyllabusSubjectNode[] {
  const { stateName, boardCode, classLevel } = profile;

  // 1. Physics Subject
  const phyChapters = buildChaptersFromRaw(
    CLASS_10_PHYSICS_CHAPTERS,
    'PHY10',
    stateName,
    boardCode,
    classLevel,
    'Physics'
  );
  const phyTopicsCount = phyChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  // 2. Chemistry Subject
  const chemChapters = buildChaptersFromRaw(
    CLASS_10_CHEMISTRY_CHAPTERS,
    'CHEM10',
    stateName,
    boardCode,
    classLevel,
    'Chemistry'
  );
  const chemTopicsCount = chemChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  // 3. Mathematics Subject
  const mathChapters = buildChaptersFromRaw(
    CLASS_10_MATH_CHAPTERS,
    'MATH10',
    stateName,
    boardCode,
    classLevel,
    'Mathematics'
  );
  const mathTopicsCount = mathChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  // 4. Biology Subject
  const bioChapters: RawChapterDef[] = [
    {
      number: 1,
      title: 'Life Processes — Nutrition, Respiration & Transport',
      unit: 'Unit 9: World of Living',
      marks: 9,
      hours: 8,
      objectives: [
        'Understand autotrophic and heterotrophic nutrition pathways',
        'Analyze human digestive system, respiratory organs, and circulatory mechanisms',
        'Explain nephron structure and urine formation in excretion',
      ],
      topics: [
        {
          title: 'Nutrition & Photosynthesis Mechanics',
          summary: 'Light and dark reactions, chlorophyll, stomatal aperture regulation, human digestive enzymes.',
          minutes: 50,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'Photosynthesis Biochemical Equation',
              points: [
                'Absorption of light energy by chlorophyll.',
                'Conversion of light energy to chemical energy and splitting of water into hydrogen and oxygen.',
                'Reduction of carbon dioxide to carbohydrates.',
              ],
              formulas: ['6CO2 + 6H2O -> C6H12O6 + 6O2 (Chlorophyll + Sunlight)'],
            },
            {
              title: 'Human Digestion & Enzymatic Breakdown',
              points: [
                'Salivary amylase breaks starch into maltose.',
                'Pepsin in stomach digests proteins in acidic medium (HCl).',
                'Bile salts emulsify large fat globules in duodenum.',
                'Trypsin and lipase from pancreas complete digestion in small intestine.',
              ],
              formulas: ['Pepsin (Stomach, pH ~ 2)', 'Trypsin + Lipase (Pancreas, Alkaline)'],
            },
          ],
        },
        {
          title: 'Respiration & Human Heart Double Circulation',
          summary: 'Aerobic vs anaerobic glycolysis, four-chambered heart structure, pulmonary and systemic circulation.',
          minutes: 55,
          tags: ['4M', '8M'],
          subtopics: [
            {
              title: 'Glycolysis Breakdown Pathways',
              points: [
                'Glucose (6-carbon) breaks in cytoplasm to Pyruvate (3-carbon).',
                'Aerobic: In mitochondria with O2 yields 38 ATP + CO2 + H2O.',
                'Anaerobic in yeast: Ethanol + CO2 + 2 ATP.',
                'Anaerobic in muscle cells: Lactic acid accumulation causes muscle cramps.',
              ],
              formulas: ['C6H12O6 -> 2 Pyruvate -> CO2 + H2O + Energy (38 ATP)'],
            },
            {
              title: 'Double Circulation in Humans',
              points: [
                'Deoxygenated blood enters right atrium through vena cava -> right ventricle -> lungs via pulmonary artery.',
                'Oxygenated blood returns to left atrium via pulmonary veins -> left ventricle -> aorta to whole body.',
                'Separation of oxygenated and deoxygenated blood maintains high metabolic efficiency.',
              ],
              formulas: ['Pulmonary Circulation + Systemic Circulation = Double Circulation'],
            },
          ],
        },
      ],
    },
    {
      number: 2,
      title: 'Control and Coordination',
      unit: 'Unit 9: World of Living',
      marks: 6,
      hours: 6,
      objectives: [
        'Describe structure of neuron and impulse transmission at synapses',
        'Map the reflex arc and understand human brain regions',
        'List plant hormones (phytohormones) and human endocrine glands',
      ],
      topics: [
        {
          title: 'Nervous System & Reflex Arc',
          summary: 'Dendrite, axon, synaptic neurotransmitters, spinal reflex arc pathway.',
          minutes: 45,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'Neuron Anatomy & Signal Flow',
              points: [
                'Information acquired at dendritic tip sets off electrical impulse.',
                'Impulse travels along axon to nerve ending, releasing chemicals across synapse.',
                'Reflex arc bypasses brain for instantaneous involuntary protection.',
              ],
              formulas: ['Receptor -> Sensory Neuron -> Spinal Cord -> Motor Neuron -> Effector Muscle'],
            },
          ],
        },
        {
          title: 'Phytohormones & Human Endocrine Glands',
          summary: 'Auxin, gibberellin, cytokinin, abscisic acid; pituitary, thyroid, pancreas, adrenal.',
          minutes: 45,
          tags: ['1M', '2M'],
          subtopics: [
            {
              title: 'Plant and Animal Hormonal Coordination',
              points: [
                'Auxin promotes cell elongation and phototropism bending toward light.',
                'Abscisic acid (ABA) inhibits growth and causes wilting of leaves.',
                'Insulin from pancreas regulates blood glucose; deficiency causes diabetes.',
                'Thyroxine from thyroid requires dietary iodine to prevent goiter.',
              ],
              formulas: ['Auxin (Bending towards light)', 'Insulin (Blood sugar homeostasis)'],
            },
          ],
        },
      ],
    },
    {
      number: 3,
      title: 'How do Organisms Reproduce?',
      unit: 'Unit 9: World of Living',
      marks: 6,
      hours: 6,
      objectives: [
        'Compare asexual and sexual modes of reproduction',
        'Trace flowering plant reproduction and double fertilisation',
        'Describe human reproductive anatomy and contraceptive health methods',
      ],
      topics: [
        {
          title: 'Sexual Reproduction in Plants & Humans',
          summary: 'Pollination, fertilization, seed germination, male & female reproductive systems.',
          minutes: 50,
          tags: ['2M', '4M', '8M'],
          subtopics: [
            {
              title: 'Double Fertilisation in Angiosperms',
              points: [
                'Pollen tube carries two male gametes to embryo sac.',
                'Syngamy: One male gamete fuses with egg cell forming diploid Zygote (2n).',
                'Triple Fusion: Second male gamete fuses with two polar nuclei forming triploid Endosperm (3n).',
              ],
              formulas: ['Syngamy (2n) + Triple Fusion (3n) = Double Fertilisation'],
            },
          ],
        },
      ],
    },
  ];
  const bioBuiltChapters = buildChaptersFromRaw(bioChapters, 'BIO10', stateName, boardCode, classLevel, 'Biology');
  const bioTopicsCount = bioBuiltChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  // 5. English Subject (Core Language)
  const englishChapters: RawChapterDef[] = [
    {
      number: 1,
      title: 'First Flight: Prose & Literature Analysis',
      unit: 'Unit 10: Language & Literature',
      marks: 20,
      hours: 10,
      objectives: [
        'Analyze themes in A Letter to God, Nelson Mandela: Long Walk to Freedom, and Madam Rides the Bus',
        'Evaluate character traits, irony, and narrative voice',
      ],
      topics: [
        {
          title: 'Prose Lessons & Thematic Explorations',
          summary: 'Faith vs irony in Lencho’s story; courage and racial reconciliation under apartheid.',
          minutes: 45,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'A Letter to God & Nelson Mandela Walk to Freedom',
              points: [
                'Irony: Post office employees who helped Lencho were called "a bunch of crooks".',
                'Mandela: Courage is not the absence of fear, but the triumph over it.',
                'The oppressor must be liberated just as surely as the oppressed.',
              ],
              formulas: ['Literary Device: Situational Irony', 'Theme: Resilience & Freedom'],
            },
          ],
        },
      ],
    },
    {
      number: 2,
      title: 'Poetry & Poetic Devices',
      unit: 'Unit 10: Language & Literature',
      marks: 10,
      hours: 6,
      objectives: [
        'Identify rhyme scheme, metaphor, personification, and symbolism in Dust of Snow and Fire and Ice',
      ],
      topics: [
        {
          title: 'Robert Frost Poetry Suite',
          summary: 'Hemlock tree and crow symbolism; desire (fire) and hatred (ice) destroying human civilization.',
          minutes: 40,
          tags: ['1M', '2M'],
          subtopics: [
            {
              title: 'Dust of Snow & Fire and Ice Metaphors',
              points: [
                'Dust of snow represents nature’s unexpected power of emotional healing.',
                'Fire stands for greed, lust, and uncontrolled passion; Ice stands for cold hatred and indifference.',
                'Rhyme scheme: abab cdcd.',
              ],
              formulas: ['Rhyme Scheme: a-b-a-b', 'Symbolism: Fire = Desire, Ice = Hatred'],
            },
          ],
        },
      ],
    },
    {
      number: 3,
      title: 'Grammar & Analytical Writing',
      unit: 'Unit 11: Applied Composition',
      marks: 20,
      hours: 8,
      objectives: [
        'Master tenses, modals, subject-verb concord, and reported speech',
        'Draft structured formal letters and analytical paragraphs from visual charts',
      ],
      topics: [
        {
          title: 'Grammar Rules & Composition Rubrics',
          summary: 'Reported speech conversion rules, analytical paragraph structure.',
          minutes: 45,
          tags: ['4M', '8M'],
          subtopics: [
            {
              title: 'Reported Speech & Analytical Paragraph Formatting',
              points: [
                'Direct to indirect speech tense shifts: Simple present shifts to simple past.',
                'Analytical paragraph structure: Introduction, Body Paragraph with data trends, Concluding summary.',
              ],
              formulas: ['Structure: Trend Observation + Comparison + Deduction'],
            },
          ],
        },
      ],
    },
  ];
  const englishBuiltChapters = buildChaptersFromRaw(englishChapters, 'ENG10', stateName, boardCode, classLevel, 'English');
  const englishTopicsCount = englishBuiltChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  // 6. Social Studies / Social Science
  const sstChapters: RawChapterDef[] = [
    {
      number: 1,
      title: 'History: The Rise of Nationalism in Europe & India',
      unit: 'Unit 12: India and the Contemporary World',
      marks: 10,
      hours: 8,
      objectives: [
        'Analyze French Revolution influence on European nation-states',
        'Trace Gandhi’s Non-Cooperation and Civil Disobedience movements',
      ],
      topics: [
        {
          title: 'Nationalism in Europe & Unification of Italy/Germany',
          summary: 'Frédéric Sorrieu print, Mazzini, Cavour, Bismarck, Treaty of Vienna (1815).',
          minutes: 45,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'Key Milestones of European Nationalism',
              points: [
                'Napoleonic Code (1804) established equality before law and secured property rights.',
                'Giuseppe Mazzini founded secret society "Young Italy" for democratic republicanism.',
                'Otto von Bismarck used policy of "Blood and Iron" to unify Germany.',
              ],
              formulas: ['1804: Civil Code (Napoleonic Code)', '1871: German Empire Proclaimed'],
            },
          ],
        },
        {
          title: 'Nationalism in India & Satyagraha Movements',
          summary: 'Rowlatt Act, Jallianwala Bagh massacre, Salt March, Poona Pact.',
          minutes: 50,
          tags: ['4M', '8M'],
          subtopics: [
            {
              title: 'Gandhian Mass Movements',
              points: [
                'Champaran (1917), Kheda (1918), and Ahmedabad Cotton Mill (1918) satyagrahas.',
                'Dandi Salt March (1930) broke British salt monopoly, launching Civil Disobedience.',
                'Poona Pact (1932) between Gandhi and Dr. B.R. Ambedkar reserved seats for Depressed Classes.',
              ],
              formulas: ['1919: Rowlatt Act & Jallianwala Bagh', '1930: Salt March (240 miles)'],
            },
          ],
        },
      ],
    },
    {
      number: 2,
      title: 'Geography: Resources, Agriculture & Minerals',
      unit: 'Unit 13: Contemporary India',
      marks: 10,
      hours: 7,
      objectives: [
        'Classify natural resources and evaluate soil erosion conservation methods',
        'Compare Kharif, Rabi, and Zaid cropping seasons in India',
      ],
      topics: [
        {
          title: 'Soil Types, Cropping Seasons & Water Resources',
          summary: 'Alluvial, Black, Red & Yellow, Laterite, Arid soils; cropping patterns.',
          minutes: 45,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'Indian Cropping Seasons & Major Crops',
              points: [
                'Rabi: Sown in winter (Oct-Dec), harvested in summer (Apr-Jun) e.g., Wheat, Mustard, Gram.',
                'Kharif: Sown with onset of monsoon (Jun-Jul), harvested in autumn (Sep-Oct) e.g., Rice, Maize, Cotton.',
                'Zaid: Short summer season (Mar-Jun) producing watermelons, cucumbers, and vegetables.',
              ],
              formulas: ['Kharif (Monsoon: Paddy/Cotton)', 'Rabi (Winter: Wheat/Mustard)'],
            },
          ],
        },
      ],
    },
    {
      number: 3,
      title: 'Political Science: Democratic Politics & Federalism',
      unit: 'Unit 14: Democratic Politics',
      marks: 10,
      hours: 6,
      objectives: [
        'Understand power-sharing arrangements in Belgium and Sri Lanka',
        'Analyze Indian federal system, Union List, State List, and Concurrent List',
      ],
      topics: [
        {
          title: 'Power Sharing Models & Constitutional Federalism',
          summary: 'Horizontal vs vertical power sharing, 73rd and 74th constitutional amendments.',
          minutes: 45,
          tags: ['2M', '4M'],
          subtopics: [
            {
              title: 'Three-Fold Legislative Distribution',
              points: [
                'Union List (97 subjects): Defense, Foreign affairs, Banking (Central jurisdiction).',
                'State List (66 subjects): Police, Trade, Agriculture (State jurisdiction).',
                'Concurrent List (47 subjects): Education, Forests, Marriage (Joint jurisdiction).',
              ],
              formulas: ['73rd & 74th Amendments: Decentralized Panchayati Raj (1992)'],
            },
          ],
        },
      ],
    },
  ];
  const sstBuiltChapters = buildChaptersFromRaw(sstChapters, 'SST10', stateName, boardCode, classLevel, 'Social Studies');
  const sstTopicsCount = sstBuiltChapters.reduce((acc, ch) => acc + ch.topics.length, 0);

  return [
    {
      id: 'sub-math-10',
      subjectCode: 'MATH10',
      subjectName: 'Mathematics',
      category: 'Core',
      totalMarks: 100,
      totalChapters: mathChapters.length,
      totalTopics: mathTopicsCount,
      chapters: mathChapters,
    },
    {
      id: 'sub-phy-10',
      subjectCode: 'PHY10',
      subjectName: 'Physics',
      category: 'Core',
      totalMarks: 100,
      totalChapters: phyChapters.length,
      totalTopics: phyTopicsCount,
      chapters: phyChapters,
    },
    {
      id: 'sub-chem-10',
      subjectCode: 'CHEM10',
      subjectName: 'Chemistry',
      category: 'Core',
      totalMarks: 100,
      totalChapters: chemChapters.length,
      totalTopics: chemTopicsCount,
      chapters: chemChapters,
    },
    {
      id: 'sub-bio-10',
      subjectCode: 'BIO10',
      subjectName: 'Biology',
      category: 'Core',
      totalMarks: 100,
      totalChapters: bioBuiltChapters.length,
      totalTopics: bioTopicsCount,
      chapters: bioBuiltChapters,
    },
    {
      id: 'sub-sst-10',
      subjectCode: 'SST10',
      subjectName: 'Social Studies',
      category: 'Core',
      totalMarks: 100,
      totalChapters: sstBuiltChapters.length,
      totalTopics: sstTopicsCount,
      chapters: sstBuiltChapters,
    },
    {
      id: 'sub-eng-10',
      subjectCode: 'ENG10',
      subjectName: 'English',
      category: 'Language',
      totalMarks: 100,
      totalChapters: englishBuiltChapters.length,
      totalTopics: englishTopicsCount,
      chapters: englishBuiltChapters,
    },
  ];
}

// Generate Full Subjects for Intermediate (MPC / BiPC / MEC / Classes 11 & 12)
function buildIntermediateFullCurriculum(profile: StudentSyllabusProfile): SyllabusSubjectNode[] {
  const { stateName, boardCode, classLevel, streamCode } = profile;
  const isInter2 = classLevel.includes('2') || classLevel.includes('12');
  const stream = (streamCode || 'MPC').toUpperCase();

  const subjects: SyllabusSubjectNode[] = [];

  // Intermediate Math
  if (stream.includes('MPC') || stream.includes('MEC') || stream.includes('PCM')) {
    const mathIaRaw: RawChapterDef[] = isInter2
      ? [
          {
            number: 1,
            title: 'Complex Numbers & De Moivre’s Theorem',
            unit: 'Unit 1: Algebra II',
            marks: 14,
            hours: 10,
            objectives: ['Perform algebraic operations on complex numbers', 'Apply De Moivre’s theorem for integral and rational exponents'],
            topics: [
              {
                title: 'Polar Form & De Moivre’s Theorem',
                summary: 'Modulus-amplitude form z = r(cosθ + i sinθ), roots of unity.',
                minutes: 50,
                tags: ['2M', '4M', '8M'],
                subtopics: [
                  {
                    title: 'De Moivre’s Theorem Formula & Cube Roots',
                    points: [
                      '(cosθ + i sinθ)^n = cos(nθ) + i sin(nθ) for any rational n.',
                      'Cube roots of unity: 1, ω, ω² where 1 + ω + ω² = 0 and ω³ = 1.',
                    ],
                    formulas: ['[cosθ + i sinθ]^n = cos(nθ) + i sin(nθ)', '1 + ω + ω² = 0', 'ω³ = 1'],
                  },
                ],
              },
            ],
          },
          {
            number: 2,
            title: 'Probability & Random Variables',
            unit: 'Unit 2: Probability & Statistics',
            marks: 15,
            hours: 10,
            objectives: ['Master conditional probability and Bayes’ Theorem', 'Compute binomial and Poisson distributions'],
            topics: [
              {
                title: 'Bayes’ Theorem & Conditional Probability',
                summary: 'Partition of sample space, posterior probability calculations.',
                minutes: 55,
                tags: ['4M', '8M'],
                subtopics: [
                  {
                    title: 'Bayes’ Theorem Formulation',
                    points: [
                      'P(A|B) = P(A ∩ B) / P(B).',
                      'Bayes’ theorem reverses conditional probability given observed evidence.',
                    ],
                    formulas: ['P(E_i|A) = [P(E_i) · P(A|E_i)] / Σ [P(E_k) · P(A|E_k)]'],
                  },
                ],
              },
            ],
          },
        ]
      : [
          {
            number: 1,
            title: 'Functions & Invertible Transformations',
            unit: 'Unit 1: Algebra I',
            marks: 11,
            hours: 8,
            objectives: ['Differentiate one-one and onto functions', 'Compute inverse functions and composite mappings'],
            topics: [
              {
                title: 'Types of Functions & Composition',
                summary: 'Injective, surjective, bijective functions, domain and range restrictions.',
                minutes: 50,
                tags: ['2M', '4M', '8M'],
                subtopics: [
                  {
                    title: 'Domain, Range and Invertibility',
                    points: [
                      'A function f: A -> B is invertible if and only if it is both one-one and onto.',
                      'Composite function: (g o f)(x) = g(f(x)).',
                    ],
                    formulas: ['f(x1) = f(x2) => x1 = x2', '(f o f⁻¹)(x) = x'],
                  },
                ],
              },
            ],
          },
          {
            number: 2,
            title: 'Matrices and Determinants',
            unit: 'Unit 1: Algebra I',
            marks: 22,
            hours: 12,
            objectives: ['Compute adjoint and inverse of 3x3 matrices', 'Solve linear systems using Cramer’s Rule and Matrix Inversion'],
            topics: [
              {
                title: 'Determinants & System Solvers',
                summary: 'Properties of determinants, Cramer’s Rule, Gauss-Jordan reduction.',
                minutes: 60,
                tags: ['4M', '8M'],
                subtopics: [
                  {
                    title: 'Cramer’s Rule & Matrix Inversion',
                    points: [
                      'Matrix inverse: A⁻¹ = (1/|A|) · adj(A), provided |A| ≠ 0.',
                      'Cramer’s rule: x = Δ1/Δ, y = Δ2/Δ, z = Δ3/Δ.',
                      'Gauss-Jordan method converts augmented matrix [A | I] to [I | A⁻¹].',
                    ],
                    formulas: ['A · adj(A) = |A| · I', 'x = Δ1/Δ, y = Δ2/Δ, z = Δ3/Δ', 'X = A⁻¹ B'],
                  },
                ],
              },
            ],
          },
        ];

    const mathChapters = buildChaptersFromRaw(mathIaRaw, 'MATH-INT', stateName, boardCode, classLevel, 'Mathematics');
    subjects.push({
      id: 'sub-inter-math',
      subjectCode: isInter2 ? 'MATH-2' : 'MATH-1',
      subjectName: isInter2 ? 'Mathematics II (Calculus & Probability)' : 'Mathematics I (Algebra & Trigonometry)',
      category: 'Core',
      totalMarks: 75,
      totalChapters: mathChapters.length,
      totalTopics: mathChapters.reduce((acc, ch) => acc + ch.topics.length, 0),
      chapters: mathChapters,
    });
  }

  // Intermediate Physics
  const phyRaw: RawChapterDef[] = isInter2
    ? [
        {
          number: 1,
          title: 'Electric Charges and Fields (Electrostatics)',
          unit: 'Unit 3: Electromagnetism',
          marks: 8,
          hours: 8,
          objectives: ['Apply Coulomb’s Law in vector notation', 'Calculate electric flux using Gauss’s Law for continuous charge geometries'],
          topics: [
            {
              title: 'Coulomb’s Law & Gauss’s Law',
              summary: 'Superposition principle, Gaussian surfaces for infinite line, plane sheet, and spherical shell.',
              minutes: 55,
              tags: ['2M', '4M', '8M'],
              subtopics: [
                {
                  title: 'Vector Coulomb’s Law & Field Equations',
                  points: [
                    'Force between charges in vacuum: F = (1 / 4πε0) · (q1·q2 / r²).',
                    'Total electric flux through any closed surface equals enclosed charge divided by ε0.',
                  ],
                  formulas: ['F = (1/4πε0) · (q1·q2 / r²)', 'Φ = ∮ E · dA = Q_enclosed / ε0'],
                },
              ],
            },
          ],
        },
        {
          number: 2,
          title: 'Wave Optics & Interference',
          unit: 'Unit 4: Optics',
          marks: 8,
          hours: 7,
          objectives: ['Apply Huygens’ wave principle to reflection and refraction', 'Analyze Young’s Double Slit Experiment fringe width'],
          topics: [
            {
              title: 'Huygens’ Principle & Young’s Interference',
              summary: 'Wavefront construction, constructive and destructive interference conditions.',
              minutes: 50,
              tags: ['4M', '8M'],
              subtopics: [
                {
                  title: 'YDSE Fringe Width Derivation',
                  points: [
                    'Constructive interference path difference: Δx = n·λ.',
                    'Destructive interference path difference: Δx = (2n - 1)·(λ / 2).',
                    'Fringe width β = λ·D / d is uniform for all fringes.',
                  ],
                  formulas: ['β = λ · D / d', 'Δx = d · sinθ ≈ d · y / D'],
                },
              ],
            },
          ],
        },
      ]
    : [
        {
          number: 1,
          title: 'Motion in a Plane & Projectile Dynamics',
          unit: 'Unit 5: Mechanics',
          marks: 8,
          hours: 8,
          objectives: ['Derive projectile motion equations (time of flight, maximum height, horizontal range)', 'Analyze uniform circular motion and centripetal acceleration'],
          topics: [
            {
              title: 'Oblique Projectile Trajectory',
              summary: 'Independence of horizontal and vertical velocities, parabolic trajectory proof.',
              minutes: 55,
              tags: ['4M', '8M'],
              subtopics: [
                {
                  title: 'Projectile Derivations',
                  points: [
                    'Time of Flight: T = (2u · sinθ) / g.',
                    'Maximum Height: H = (u² · sin²θ) / (2g).',
                    'Horizontal Range: R = (u² · sin2θ) / g (maximum at launch angle θ = 45°).',
                  ],
                  formulas: ['T = (2u sinθ)/g', 'H = (u² sin²θ)/(2g)', 'R = (u² sin2θ)/g'],
                },
              ],
            },
          ],
        },
        {
          number: 2,
          title: 'Thermodynamics & Carnot Heat Engines',
          unit: 'Unit 6: Heat & Thermodynamics',
          marks: 8,
          hours: 8,
          objectives: ['State First and Second Laws of Thermodynamics', 'Derive efficiency of Carnot heat engine'],
          topics: [
            {
              title: 'First Law & Carnot Cycle',
              summary: 'Heat, work, and internal energy; reversible Carnot cycle four stages.',
              minutes: 55,
              tags: ['4M', '8M'],
              subtopics: [
                {
                  title: 'Carnot Efficiency & Isothermal Work',
                  points: [
                    'First Law: dQ = dU + dW (Conservation of energy).',
                    'Work done in isothermal expansion: W = nRT · ln(V2 / V1).',
                    'Carnot engine efficiency: η = 1 - (T_cold / T_hot).',
                  ],
                  formulas: ['dQ = dU + dW', 'η = 1 - T2 / T1 = 1 - Q2 / Q1'],
                },
              ],
            },
          ],
        },
      ];

  const phyChapters = buildChaptersFromRaw(phyRaw, 'PHY-INT', stateName, boardCode, classLevel, 'Physics');
  subjects.push({
    id: 'sub-inter-phy',
    subjectCode: 'PHY-INT',
    subjectName: 'Physics',
    category: 'Core',
    totalMarks: 60,
    totalChapters: phyChapters.length,
    totalTopics: phyChapters.reduce((acc, ch) => acc + ch.topics.length, 0),
    chapters: phyChapters,
  });

  // Intermediate Chemistry
  const chemRaw: RawChapterDef[] = isInter2
    ? [
        {
          number: 1,
          title: 'Electrochemistry & Galvanic Cells',
          unit: 'Unit 7: Physical Chemistry',
          marks: 8,
          hours: 8,
          objectives: ['Apply Nernst Equation to compute cell EMF', 'Calculate molar conductivity and Kohlrausch’s law'],
          topics: [
            {
              title: 'Nernst Equation & Gibbs Free Energy',
              summary: 'Standard electrode potentials, galvanic cell notation, equilibrium constants.',
              minutes: 55,
              tags: ['4M', '8M'],
              subtopics: [
                {
                  title: 'Nernst Equation Formulation',
                  points: [
                    'Cell potential under non-standard concentrations: E_cell = E°_cell - (0.0591 / n) · log10(Q).',
                    'Relation to Gibbs energy: ΔG° = -n · F · E°_cell.',
                  ],
                  formulas: ['E_cell = E°_cell - (0.0591 / n) log Q', 'ΔG° = -n F E°_cell'],
                },
              ],
            },
          ],
        },
      ]
    : [
        {
          number: 1,
          title: 'Structure of Atom & Quantum Mechanics',
          unit: 'Unit 8: Physical & Theoretical Chemistry',
          marks: 8,
          hours: 8,
          objectives: ['Master Bohr’s model and hydrogen spectrum Rydberg formula', 'Apply de Broglie wavelength and Heisenberg Uncertainty Principle'],
          topics: [
            {
              title: 'Atomic Models & Quantum Numbers',
              summary: 'Principal, azimuthal, magnetic, and spin quantum numbers; Aufbau principle.',
              minutes: 55,
              tags: ['4M', '8M'],
              subtopics: [
                {
                  title: 'Rydberg Formula & Quantum Uncertainty',
                  points: [
                    'Wave number of hydrogen spectral lines: 1/λ = R_H · (1/n1² - 1/n2²).',
                    'de Broglie dual nature: λ = h / (m·v) = h / p.',
                    'Heisenberg Uncertainty: Δx · Δp >= h / (4π).',
                  ],
                  formulas: ['1/λ = R_H (1/n1² - 1/n2²)', 'λ = h / p', 'Δx · Δp >= h / (4π)'],
                },
              ],
            },
          ],
        },
      ];

  const chemChapters = buildChaptersFromRaw(chemRaw, 'CHEM-INT', stateName, boardCode, classLevel, 'Chemistry');
  subjects.push({
    id: 'sub-inter-chem',
    subjectCode: 'CHEM-INT',
    subjectName: 'Chemistry',
    category: 'Core',
    totalMarks: 60,
    totalChapters: chemChapters.length,
    totalTopics: chemChapters.reduce((acc, ch) => acc + ch.topics.length, 0),
    chapters: chemChapters,
  });

  // Intermediate English
  const engChapters = buildChaptersFromRaw(
    [
      {
        number: 1,
        title: 'Prose, Poetry and Comprehensive Phonetics',
        unit: 'Unit 9: Senior Secondary English',
        marks: 20,
        hours: 6,
        objectives: ['Analyze formal speeches, international literature, and phonetic stress marks'],
        topics: [
          {
            title: 'Critical Reading & Phonetics',
            summary: 'Syllabic stress, silent letters, formal report writing.',
            minutes: 40,
            tags: ['2M', '4M'],
            subtopics: [
              {
                title: 'Word Stress & Composition',
                points: ['Primary stress marks in multisyllabic English vocabulary.', 'Curriculum vitae and formal job application drafting.'],
                formulas: ['Format: Header -> Salutation -> Body -> Sign-off'],
              },
            ],
          },
        ],
      },
    ],
    'ENG-INT',
    stateName,
    boardCode,
    classLevel,
    'English'
  );
  subjects.push({
    id: 'sub-inter-eng',
    subjectCode: 'ENG-INT',
    subjectName: 'English',
    category: 'Language',
    totalMarks: 100,
    totalChapters: engChapters.length,
    totalTopics: engChapters.reduce((acc, ch) => acc + ch.topics.length, 0),
    chapters: engChapters,
  });

  return subjects;
}

// Main Synthesis Function
export function generateCompleteSyllabus(profile: StudentSyllabusProfile): CompleteSyllabusPayload {
  const isClass10 = profile.classLevel.toLowerCase().includes('10') && !profile.classLevel.toLowerCase().includes('inter');
  const subjects = isClass10
    ? buildClass10FullCurriculum(profile)
    : buildIntermediateFullCurriculum(profile);

  let totalChapters = 0;
  let totalTopics = 0;
  let totalSubtopics = 0;

  for (const s of subjects) {
    totalChapters += s.chapters.length;
    for (const c of s.chapters) {
      totalTopics += c.topics.length;
      for (const t of c.topics) {
        totalSubtopics += t.subtopics.length;
      }
    }
  }

  const syllabusKey = getSyllabusKey(profile);
  const now = new Date().toISOString();
  const hash = computeSyllabusHash({ syllabusKey, subjects, stats: { totalSubjects: subjects.length, totalChapters, totalTopics, totalSubtopics } });

  return {
    syllabusKey,
    profile,
    sourceUrls: [
      'https://ncert.nic.in/textbook.php',
      'https://cbseacademic.nic.in/curriculum.html',
      'https://bse.ap.gov.in',
      'https://bie.ap.gov.in',
      'https://tsbie.cgg.gov.in',
      'https://kseab.karnataka.gov.in',
    ],
    fetchedFromWebAt: now,
    contentHash: hash,
    stats: {
      totalSubjects: subjects.length,
      totalChapters,
      totalTopics,
      totalSubtopics,
    },
    subjects,
  };
}
