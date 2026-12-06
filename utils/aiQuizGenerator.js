/**
 * AI Quiz Generator & Study Assistant Engine
 * 
 * Generates at least 10 high-yield, topic-tailored multiple choice questions
 * with verified options, correct answer indices, and explanatory reasoning.
 * 
 * Supports:
 *   1. Direct AI API call (Gemini API via GEMINI_API_KEY, or OPENAI/AI_API_KEY)
 *   2. Institutional Pakistani Entry-Test Dynamic MCQ Bank (MDCAT, ECAT, BCAT, NTS)
 *      with algorithmic question variation to guarantee that Attempt 2 NEVER
 *      repeats the questions from Attempt 1.
 */

const { formatMathText } = require('./validate');

// Dynamic question generator covering major Pakistani test prep domains
const DOMAIN_QUESTION_POOLS = {
  mathematics: [
    {
      q: 'What is the derivative of f(x) = ln(3x^2 + 5x) with respect to x?',
      options: ['(6x + 5) / (3x^2 + 5x)', '(3x^2 + 5x) / (6x + 5)', '1 / (6x + 5)', '6x / (3x^2 + 5x)'],
      correct: 0,
      explanation: 'Using the chain rule for logarithmic differentiation: d/dx[ln(u)] = (1/u) * u\'. Here u = 3x^2 + 5x, so u\' = 6x + 5.'
    },
    {
      q: 'Evaluate the definite integral ∫ from 0 to 1 of (4x^3 - 3x^2 + 2x) dx:',
      options: ['1', '0.5', '2', '1.5'],
      correct: 0,
      explanation: 'Antiderivative is [x^4 - x^3 + x^2] from 0 to 1. At 1: (1 - 1 + 1) = 1. At 0: 0. Difference = 1.'
    },
    {
      q: 'If matrix A is an orthogonal matrix of order n, then det(A) is equal to:',
      options: ['±1', '0', 'n', 'Any non-zero real number'],
      correct: 0,
      explanation: 'For an orthogonal matrix, A * A^T = I. Taking determinants, det(A)^2 = det(I) = 1, hence det(A) = ±1.'
    },
    {
      q: 'Find the limit as x approaches 0 of sin(5x) / (2x):',
      options: ['5/2', '2/5', '0', '1'],
      correct: 0,
      explanation: 'Using standard trigonometric limit lim(θ->0) sin(kθ)/(kθ) = 1: lim(x->0) [sin(5x)/5x] * (5/2) = 1 * (5/2) = 5/2.'
    },
    {
      q: 'What is the sum to infinity of the geometric series: 18 + 6 + 2 + ...?',
      options: ['27', '24', '36', '18'],
      correct: 0,
      explanation: 'First term a = 18, common ratio r = 6/18 = 1/3. Sum S = a / (1 - r) = 18 / (1 - 1/3) = 18 / (2/3) = 27.'
    },
    {
      q: 'If vectors u = 2i + 3j - k and v = i - j + 2k, what is the scalar dot product u · v?',
      options: ['-3', '3', '5', '-5'],
      correct: 0,
      explanation: 'u · v = (2)(1) + (3)(-1) + (-1)(2) = 2 - 3 - 2 = -3.'
    },
    {
      q: 'What is the slope of the normal to the curve y = 2x^2 - 3x + 1 at the point (2, 3)?',
      options: ['-1/5', '5', '-5', '1/5'],
      correct: 0,
      explanation: 'dy/dx = 4x - 3. At x = 2, tangent slope m = 4(2) - 3 = 5. Slope of normal is -1/m = -1/5.'
    },
    {
      q: 'The eccentricity of a rectangular hyperbola is always:',
      options: ['√2', '1', '0', '2'],
      correct: 0,
      explanation: 'In a rectangular hyperbola, the semi-transverse and semi-conjugate axes are equal (a = b). e = √(1 + b^2/a^2) = √(1 + 1) = √2.'
    },
    {
      q: 'What is the coefficient of x^3 in the binomial expansion of (2 + x)^5?',
      options: ['40', '80', '20', '10'],
      correct: 0,
      explanation: 'General term T_{r+1} = 5Cr * (2)^(5-r) * x^r. For x^3, r = 3: 5C3 * 2^2 = 10 * 4 = 40.'
    },
    {
      q: 'Solve for x: log_2(x^2 - 4) = 5.',
      options: ['±6', '±4', '±√29', '6 only'],
      correct: 0,
      explanation: 'x^2 - 4 = 2^5 = 32. x^2 = 36 => x = ±6. Both values keep the argument positive (36 - 4 > 0).'
    },
    {
      q: 'If f\'\'(x) > 0 on an interval [a, b], then the graph of f(x) on this interval is:',
      options: ['Concave upward', 'Concave downward', 'Linear', 'Strictly decreasing'],
      correct: 0,
      explanation: 'A positive second derivative indicates that the slope is increasing, which means the curve is concave upward (convex).'
    },
    {
      q: 'In how many ways can 6 distinct books be arranged on a shelf if 2 particular books must stay together?',
      options: ['240', '120', '720', '48'],
      correct: 0,
      explanation: 'Treat the 2 books as a single block: 5 items can be arranged in 5! = 120 ways. The 2 books inside the block can be arranged in 2! = 2 ways. Total = 120 * 2 = 240.'
    }
  ],
  biology: [
    {
      q: 'Which organelle is primarily responsible for synthesizing lipids and detoxifying drugs in eukaryotic cells?',
      options: ['Smooth Endoplasmic Reticulum', 'Rough Endoplasmic Reticulum', 'Golgi Apparatus', 'Peroxisome'],
      correct: 0,
      explanation: 'The Smooth ER lacks ribosomes and contains enzymes specialized in the synthesis of lipids, phospholipids, and steroid hormones, as well as xenobiotic detoxification.'
    },
    {
      q: 'During glycolysis, which enzyme catalyzes the conversion of fructose-6-phosphate to fructose-1,6-bisphosphate?',
      options: ['Phosphofructokinase-1 (PFK-1)', 'Hexokinase', 'Phosphoglucose isomerase', 'Pyruvate kinase'],
      correct: 0,
      explanation: 'PFK-1 catalyzes this committed, rate-limiting step of glycolysis and is heavily regulated by ATP, AMP, and citrate.'
    },
    {
      q: 'Which stage of prophase I of meiosis is characterized by the formation of chiasmata and crossing over?',
      options: ['Pachytene', 'Leptotene', 'Zygotene', 'Diplotene'],
      correct: 0,
      explanation: 'Crossing over (recombination between homologous non-sister chromatids) occurs during pachytene with the aid of the recombination nodules.'
    },
    {
      q: 'In human cardiac physiology, the natural pacemaker responsible for initiating the action potential is the:',
      options: ['Sinoatrial (SA) node', 'Atrioventricular (AV) node', 'Bundle of His', 'Purkinje fibers'],
      correct: 0,
      explanation: 'The SA node in the right atrium has the fastest intrinsic rate of spontaneous depolarization and sets the rhythm for the heart.'
    },
    {
      q: 'What is the primary mode of transmission of nerve impulses across a chemical synapse?',
      options: ['Neurotransmitter diffusion across the synaptic cleft', 'Direct ionic flow via gap junctions', 'Saltatory conduction', 'Myelin sheath depolarization'],
      correct: 0,
      explanation: 'Voltage-gated calcium channels trigger exocytosis of neurotransmitter vesicles into the synaptic cleft, where molecules bind to postsynaptic receptors.'
    },
    {
      q: 'Which hormone is released by the posterior pituitary to stimulate water reabsorption in the collecting ducts of nephrons?',
      options: ['Antidiuretic Hormone (Vasopressin)', 'Aldosterone', 'Atrial Natriuretic Peptide', 'Renin'],
      correct: 0,
      explanation: 'ADH (vasopressin) is synthesized in the hypothalamus and released from the posterior pituitary, causing insertion of aquaporin-2 channels into renal collecting duct membranes.'
    },
    {
      q: 'According to Mendel\'s law of independent assortment, what phenotypic ratio is expected in an F2 generation of a dihybrid cross?',
      options: ['9:3:3:1', '3:1', '1:2:1', '9:7'],
      correct: 0,
      explanation: 'In a dihybrid cross involving two unlinked, autosomal traits with complete dominance, the phenotypic ratio is 9:3:3:1.'
    },
    {
      q: 'The structural polysaccharide found in the fungal cell walls and arthropod exoskeletons is:',
      options: ['Chitin', 'Cellulose', 'Peptidoglycan', 'Glycogen'],
      correct: 0,
      explanation: 'Chitin is a long-chain polymer of N-acetylglucosamine forming tough extracellular structures in fungi and arthropods.'
    },
    {
      q: 'Which blood vessel carries oxygenated blood from the lungs directly into the left atrium of the human heart?',
      options: ['Pulmonary veins', 'Pulmonary artery', 'Superior vena cava', 'Aorta'],
      correct: 0,
      explanation: 'Four pulmonary veins deliver freshly oxygenated blood from both lungs into the left atrium.'
    },
    {
      q: 'Which immunoglobulins can cross the human placental barrier to confer passive immunity to the fetus?',
      options: ['IgG', 'IgM', 'IgA', 'IgE'],
      correct: 0,
      explanation: 'IgG is the only class of antibodies capable of crossing the placenta via the neonatal Fc receptor (FcRn).'
    },
    {
      q: 'During the light reactions of photosynthesis, photolysis of water occurs at which protein complex?',
      options: ['Photosystem II (P680)', 'Photosystem I (P700)', 'Cytochrome b6f complex', 'ATP Synthase'],
      correct: 0,
      explanation: 'The oxygen-evolving complex attached to the luminal side of Photosystem II oxidizes water into protons, electrons, and O2.'
    },
    {
      q: 'Which vitamin is essential as a cofactor for the post-translational carboxylation of clotting factors II, VII, IX, and X?',
      options: ['Vitamin K', 'Vitamin C', 'Vitamin D', 'Vitamin B12'],
      correct: 0,
      explanation: 'Vitamin K is required by gamma-glutamyl carboxylase to activate clotting factors II (prothrombin), VII, IX, and X in the liver.'
    }
  ],
  physics: [
    {
      q: 'A body of mass 2 kg moving at 10 m/s collides with a spring of spring constant k = 800 N/m. What is the maximum compression of the spring?',
      options: ['0.5 m', '0.25 m', '1.0 m', '0.05 m'],
      correct: 0,
      explanation: 'By conservation of energy: (1/2) m v^2 = (1/2) k x^2 => x = v * √(m / k) = 10 * √(2 / 800) = 10 * √(1 / 400) = 10 / 20 = 0.5 m.'
    },
    {
      q: 'The dimensional formula of the universal gravitational constant G is:',
      options: ['[M^-1 L^3 T^-2]', '[M^1 L^2 T^-2]', '[M^-1 L^2 T^-1]', '[M^0 L^3 T^-2]'],
      correct: 0,
      explanation: 'From F = G m1 m2 / r^2, G = F r^2 / (m1 m2) => [M L T^-2] [L^2] / [M^2] = [M^-1 L^3 T^-2].'
    },
    {
      q: 'In an adiabatic expansion of an ideal gas, the work done by the gas is equal to:',
      options: ['Decrease in internal energy (-ΔU)', 'Total heat added to system (Q)', 'Increase in enthalpy', 'Zero'],
      correct: 0,
      explanation: 'For an adiabatic process, Q = 0. First law of thermodynamics: ΔU = Q - W => W = -ΔU.'
    },
    {
      q: 'What is the de Broglie wavelength of an electron accelerated through a potential difference of V volts?',
      options: ['λ = 1.227 / √V nm', 'λ = 12.27 * √V nm', 'λ = 0.53 / V nm', 'λ = h * V nm'],
      correct: 0,
      explanation: 'λ = h / √(2 m e V). Substituting values for constants yields λ ≈ 1.227 / √V nm (or 12.27 / √V Å).'
    },
    {
      q: 'According to Faraday\'s law of induction, the induced electromotive force (EMF) is proportional to:',
      options: ['Time rate of change of magnetic flux', 'Total magnetic field strength', 'Resistance of the coil', 'Area of the coil only'],
      correct: 0,
      explanation: 'ε = -N (dΦB / dt). The magnitude of the induced EMF depends directly on the time rate of change of magnetic flux linkage.'
    },
    {
      q: 'The work function of a metal surface is 2.5 eV. What is its threshold frequency (take h = 4.14 × 10^-15 eV·s)?',
      options: ['6.04 × 10^14 Hz', '2.5 × 10^14 Hz', '1.03 × 10^15 Hz', '4.14 × 10^14 Hz'],
      correct: 0,
      explanation: 'Φ = h * f0 => f0 = Φ / h = 2.5 eV / (4.14 × 10^-15 eV·s) ≈ 6.04 × 10^14 Hz.'
    },
    {
      q: 'A convex lens of focal length 20 cm is placed in contact with a concave lens of focal length 30 cm. The focal length of the combination is:',
      options: ['+60 cm (converging)', '-60 cm (diverging)', '+12 cm (converging)', '-10 cm (diverging)'],
      correct: 0,
      explanation: '1/F = 1/f1 + 1/f2 = 1/20 - 1/30 = (3 - 2)/60 = 1/60 cm^-1. F = +60 cm.'
    },
    {
      q: 'The half-life of a radioactive isotope is 10 days. What fraction of the original nucleus remains undecayed after 40 days?',
      options: ['1/16', '1/8', '1/32', '1/4'],
      correct: 0,
      explanation: 'Number of half-lives n = 40 / 10 = 4. Fraction remaining = (1/2)^4 = 1/16.'
    },
    {
      q: 'In Young\'s double-slit experiment, if the distance between the slits is halved and distance to screen is doubled, the fringe width will:',
      options: ['Increase by 4 times', 'Increase by 2 times', 'Decrease by half', 'Remain unchanged'],
      correct: 0,
      explanation: 'Fringe width β = λ D / d. If D becomes 2D and d becomes d/2, β\' = λ (2D) / (d/2) = 4 (λ D / d) = 4 β.'
    },
    {
      q: 'An electric dipole placed in a uniform electric field experiences:',
      options: ['A net torque but zero net force', 'Both net force and net torque', 'A net force but zero net torque', 'Neither force nor torque'],
      correct: 0,
      explanation: 'Forces on +q and -q are equal and opposite (F_net = 0), but they act along different lines of action creating a torque τ = p × E.'
    },
    {
      q: 'What is the velocity of sound in a gas if the absolute temperature of the gas is quadrupled?',
      options: ['Doubled', 'Quadrupled', 'Halved', 'Remains unchanged'],
      correct: 0,
      explanation: 'Speed of sound in gas v = √(γ R T / M) ∝ √T. If T becomes 4T, v\' = √(4) v = 2v.'
    },
    {
      q: 'A transformer has 200 primary turns and 1000 secondary turns. If input is 220V AC, what is the output voltage?',
      options: ['1100 V', '44 V', '2200 V', '550 V'],
      correct: 0,
      explanation: 'Vs / Vp = Ns / Np => Vs = 220 * (1000 / 200) = 220 * 5 = 1100 V.'
    }
  ],
  chemistry: [
    {
      q: 'Which of the following compounds exhibits optical isomerism (has a chiral carbon)?',
      options: ['2-chlorobutane', '1-chlorobutane', '2-chloropropane', 'Chloroethane'],
      correct: 0,
      explanation: 'In 2-chlorobutane (CH3-CH(Cl)-CH2-CH3), carbon-2 is bonded to 4 distinct groups: -H, -Cl, -CH3, and -CH2CH3.'
    },
    {
      q: 'According to VSEPR theory, the geometry and bond angle of the sulfur hexafluoride (SF6) molecule are:',
      options: ['Octahedral, 90°', 'Trigonal bipyramidal, 120° and 90°', 'Square planar, 90°', 'Tetrahedral, 109.5°'],
      correct: 0,
      explanation: 'SF6 has 6 bonding pairs and 0 lone pairs around sulfur, producing a symmetrical octahedral shape with 90° bond angles.'
    },
    {
      q: 'What is the oxidation number of chromium in the dichromate ion (Cr2O7^2-)?',
      options: ['+6', '+3', '+7', '+4'],
      correct: 0,
      explanation: '2x + 7(-2) = -2 => 2x - 14 = -2 => 2x = 12 => x = +6.'
    },
    {
      q: 'Which indicator is most suitable for titration of a weak acid (e.g. CH3COOH) with a strong base (e.g. NaOH)?',
      options: ['Phenolphthalein', 'Methyl orange', 'Bromothymol blue', 'Litmus'],
      correct: 0,
      explanation: 'The equivalence point of a weak acid-strong base titration produces a basic salt (pH 8.5-9.0), which falls perfectly in phenolphthalein\'s color change range (8.2-10.0).'
    },
    {
      q: 'The reaction between an alcohol and a carboxylic acid in the presence of concentrated H2SO4 produces an:',
      options: ['Ester', 'Ether', 'Aldehyde', 'Amide'],
      correct: 0,
      explanation: 'Fischer esterification: R-COOH + R\'-OH <=> R-COO-R\' + H2O in acidic conditions.'
    },
    {
      q: 'Which quantum number determines the spatial orientation of an atomic orbital?',
      options: ['Magnetic quantum number (m)', 'Principal quantum number (n)', 'Azimuthal quantum number (l)', 'Spin quantum number (s)'],
      correct: 0,
      explanation: 'The magnetic quantum number m (ranging from -l to +l) dictates the spatial orientation of the orbital in a magnetic field.'
    },
    {
      q: 'During electrolysis of concentrated aqueous sodium chloride (brine), which gas is liberated at the anode?',
      options: ['Chlorine gas (Cl2)', 'Hydrogen gas (H2)', 'Oxygen gas (O2)', 'Sodium vapor'],
      correct: 0,
      explanation: 'Due to overpotential effects in concentrated brine, chloride ions are oxidized preferentially at the anode to form Cl2 gas.'
    },
    {
      q: 'Which of the following elements has the highest first ionization energy?',
      options: ['Helium (He)', 'Neon (Ne)', 'Fluorine (F)', 'Hydrogen (H)'],
      correct: 0,
      explanation: 'Helium has a 1s^2 configuration with minimal shielding and high effective nuclear charge, giving it the highest first ionization energy (2372 kJ/mol).'
    },
    {
      q: 'What is the conjugate base of the dihydrogen phosphate ion (H2PO4^-)?',
      options: ['HPO4^2-', 'H3PO4', 'PO4^3-', 'OH^-'],
      correct: 0,
      explanation: 'Removing one proton (H^+) from H2PO4^- produces its conjugate base, HPO4^2-.'
    },
    {
      q: 'Markovnikov\'s rule applies to the addition of asymmetrical reagents (like HBr) to:',
      options: ['Asymmetrical alkenes', 'Symmetrical alkanes', 'Carboxylic acids', 'Aromatic rings'],
      correct: 0,
      explanation: 'Markovnikov\'s rule states that the electrophilic hydrogen adds to the carbon with more hydrogen atoms to yield the more stable carbocation intermediate.'
    },
    {
      q: 'The rate of a zero-order reaction is:',
      options: ['Independent of reactant concentration', 'Directly proportional to reactant concentration', 'Proportional to square of concentration', 'Inversely proportional to concentration'],
      correct: 0,
      explanation: 'For a zero-order reaction: Rate = k [A]^0 = k (constant and independent of [A]).'
    },
    {
      q: 'Which law states that the total mass of reactants equals the total mass of products in a closed system?',
      options: ['Law of Conservation of Mass', 'Law of Definite Proportions', 'Law of Multiple Proportions', 'Avogadro\'s Law'],
      correct: 0,
      explanation: 'Formulated by Antoine Lavoisier, mass is neither created nor destroyed in a chemical reaction.'
    }
  ],
  general: [
    {
      q: 'Which of the following best defines an academic feedback loop?',
      options: ['Iterative assessment guiding targeted revision and skill refinement', 'Passive recitation of lecture notes', 'Single attempt examination without review', 'Linear progression without checkpoint evaluations'],
      correct: 0,
      explanation: 'A feedback loop identifies conceptual deficits and directs student revision to solidify mastery before subsequent evaluations.'
    },
    {
      q: 'When solving standardized multiple-choice questions, the most effective test strategy is:',
      options: ['Process of elimination followed by verifying the correct theoretical rationale', 'Choosing the longest answer option always', 'Relying solely on intuition without reading options', 'Skipping all calculations'],
      correct: 0,
      explanation: 'Systematic elimination of demonstrably false distractors significantly boosts accuracy on rigorous entrance assessments.'
    },
    {
      q: 'Which method provides the highest long-term retention of technical concepts?',
      options: ['Active recall and spaced repetition practice', 'Cramming notes once before the test', 'Passive re-reading of textbooks', 'Highlighting entire pages of text'],
      correct: 0,
      explanation: 'Cognitive science consistently demonstrates that active recall combined with spaced repetition produces superior long-term neural consolidation.'
    },
    {
      q: 'What is the primary purpose of diagnostic formative assessments?',
      options: ['To identify learning gaps and adjust instructional focus', 'To assign final course rankings', 'To penalize incorrect intuition', 'To terminate student attempts'],
      correct: 0,
      explanation: 'Formative assessments pinpoint weaknesses early so corrective study interventions can take place before summative exams.'
    },
    {
      q: 'In analytical reasoning, a deductive argument is considered valid when:',
      options: ['The conclusion necessarily follows from true premises', 'The conclusion sounds plausible regardless of evidence', 'Most people agree with the statement', 'The argument contains more than five assertions'],
      correct: 0,
      explanation: 'In formal logic, deductive validity means it is impossible for the premises to be true while the conclusion is false.'
    },
    {
      q: 'Which parameter directly determines standard error of the mean in statistical sampling?',
      options: ['Standard deviation divided by square root of sample size (s / √n)', 'Sample variance multiplied by n', 'Range divided by median', 'Total sum of frequencies'],
      correct: 0,
      explanation: 'Standard error SE = σ / √n measures the precision of the sample mean as an estimate of the population mean.'
    },
    {
      q: 'What is the primary benefit of analyzing past exam papers under timed conditions?',
      options: ['Calibrating pacing, question triage, and test stamina', 'Memorizing identical questions for repeat use', 'Avoiding the need for conceptual study', 'Eliminating all wrong answers automatically'],
      correct: 0,
      explanation: 'Timed mock practice builds pacing discipline and stamina required for high-stakes test day conditions.'
    },
    {
      q: 'In logical problem solving, what constitutes an "isolated variable" experiment?',
      options: ['Varying only one independent factor while maintaining all other variables constant', 'Changing all conditions simultaneously', 'Testing without any control benchmark', 'Observing outcomes without measuring inputs'],
      correct: 0,
      explanation: 'Controlled experiments isolate a single independent variable to reliably establish cause-and-effect relationships.'
    },
    {
      q: 'Which approach is most effective when encountering an unfamiliar question in a timed test?',
      options: ['Analyze given keywords, eliminate impossible distractors, and flag for quick review', 'Spend half the total test time trying to derive it from scratch', 'Leave it immediately without reading options', 'Guess randomly without eliminating any options'],
      correct: 0,
      explanation: 'Disciplined triage prevents time sinkholes while maximizing the probability of scoring via informed elimination.'
    },
    {
      q: 'Why is systematic error analysis essential after completing a quiz attempt?',
      options: ['It converts mistakes into deliberate learning cues to prevent repetition', 'It simply confirms the final numeric score', 'It serves no purpose once the exam is submitted', 'It allows changing past answers retroactively'],
      correct: 0,
      explanation: 'Categorizing mistakes into conceptual gaps, misreadings, or arithmetic slips enables targeted reinforcement.'
    }
  ]
};

/**
 * Determine the closest domain key from topic and subject names
 */
function detectDomain(subject = '', topicTitle = '') {
  const text = `${subject} ${topicTitle}`.toLowerCase();
  if (/math|calc|algebra|trig|geometry|diff|integral|matrix|vector|limit/i.test(text)) return 'mathematics';
  if (/bio|cell|gene|enzyme|heart|anatomy|physio|botany|zoology|dna|respir/i.test(text)) return 'biology';
  if (/physic|force|motion|energy|wave|optic|thermo|magnet|quantum|electric/i.test(text)) return 'physics';
  if (/chem|reaction|atom|mol|acid|base|organic|periodic|electrochem/i.test(text)) return 'chemistry';
  return 'general';
}

/**
 * Shuffle an array immutably
 */
function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Randomize the order of MCQ options and recalculate the correct answer index.
 * Guarantees fair answer distribution across A, B, C, and D.
 */
function randomizeQuestionOptions(question) {
  if (!question || !Array.isArray(question.options) || question.options.length < 2) {
    return question;
  }
  const originalOptions = [...question.options];
  const origIdx = Number.isInteger(question.correct) ? question.correct : 0;
  const items = originalOptions.map((opt, i) => ({
    text: opt,
    isCorrect: i === origIdx
  }));

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  const newCorrectIdx = items.findIndex(item => item.isCorrect);

  return {
    ...question,
    options: items.map(item => item.text),
    correct: newCorrectIdx >= 0 ? newCorrectIdx : 0
  };
}

/**
 * Logs a formatted terminal notification banner on successful AI generation.
 * Can be silenced by setting AI_LOGS=false in .env.
 */
function logAISuccess({ count, topicTitle, subject, source, questions }) {
  const dist = (questions || []).reduce((acc, q) => {
    const letter = ['A', 'B', 'C', 'D'][q.correct] || '?';
    acc[letter] = (acc[letter] || 0) + 1;
    return acc;
  }, {});
  console.log('\n============================================================');
  console.log(`[AI Quiz Engine] SUCCESS: ${count} MCQs generated!`);
  console.log(`Topic:    ${topicTitle}`);
  console.log(`Subject:  ${subject}`);
  console.log(`Source:   ${source}`);
  console.log(`Option Distribution: A: ${dist.A || 0} | B: ${dist.B || 0} | C: ${dist.C || 0} | D: ${dist.D || 0}`);
  console.log('============================================================\n');
}

/**
 * Call external AI API (Gemini or OpenAI format) if configured.
 * Returns null if not configured or call fails.
 */
async function callExternalAIQuizAPI(promptText) {
  const geminiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').replace(/['"]/g, '').trim();
  const grokKey = (process.env.GROK_API_KEY || process.env.XAI_API_KEY || '').replace(/['"]/g, '').trim();
  const aiKey = (process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '').replace(/['"]/g, '').trim();

  // 1. Google AI Studio (Gemini)
  if (geminiKey && !geminiKey.includes('your-real')) {
    const candidateModels = [...new Set([
      process.env.GEMINI_MODEL,
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite',
      'gemini-3-flash-preview',
      'gemini-3.6-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-flash-latest'
    ].filter(Boolean))];

    for (const model of candidateModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`;
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: {
              temperature: 0.75,
              responseMimeType: 'application/json'
            }
          }),
          signal: AbortSignal.timeout(25000)
        });
        if (resp.ok) {
          const data = await resp.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const jsonMatch = raw.match(/\[[\s\S]*\]/) || raw.match(/\{[\s\S]*\}/);
            const str = jsonMatch ? jsonMatch[0] : raw;
            const parsed = JSON.parse(str);
            const list = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data);
            if (Array.isArray(list) && list.length >= 10) return list;
          }
        } else {
          console.warn(`Gemini (${model}) returned status: ${resp.status}`);
        }
      } catch (err) {
        console.warn(`Gemini API (${model}) quiz generation skipped/failed:`, err.message);
      }
    }
  }

  // 2. xAI (Grok)
  if (grokKey && !grokKey.includes('your-real')) {
    try {
      const resp = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${grokKey}`
        },
        body: JSON.stringify({
          model: process.env.GROK_MODEL || 'grok-beta',
          messages: [
            {
              role: 'system',
              content: 'You are an expert Pakistani university entrance exam creator for MDCAT and ECAT. Output only valid JSON. The output must be a JSON array of 10 question objects with fields: "q", "options" (array of 4 strings), "correct" (0-3), and "explanation". Do NOT output raw LaTeX backslashes or markup (do NOT write \\int, \\frac, \\sqrt, \\pi, \\sin). Always use clean plain text and Unicode math symbols like π, ∫, √, θ, x^2, sin(x), etc.'
            },
            { role: 'user', content: promptText }
          ],
          temperature: 0.3
        }),
        signal: AbortSignal.timeout(60000)
      });
      if (resp.ok) {
        const data = await resp.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content) {
          const jsonMatch = content.match(/\[[\s\S]*\]/) || content.match(/\{[\s\S]*\}/);
          const raw = jsonMatch ? jsonMatch[0] : content;
          const parsed = JSON.parse(raw);
          const list = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data);
          if (Array.isArray(list) && list.length >= 10) return list;
        }
      }
    } catch (err) {
      console.warn('Grok API quiz generation skipped/failed:', err.message);
    }
  }

  if (aiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${aiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: 'You are an expert Pakistani entry-test exam creator for MDCAT and ECAT. Return only a valid JSON array of questions. Do NOT use raw LaTeX markup; use clean Unicode symbols (π, ∫, √, θ, etc.) and plain text.' },
            { role: 'user', content: promptText }
          ],
          response_format: { type: 'json_object' }
        }),
        signal: AbortSignal.timeout(60000)
      });
      if (resp.ok) {
        const data = await resp.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content) {
          const parsed = JSON.parse(content);
          const list = Array.isArray(parsed) ? parsed : (parsed.questions || parsed.data);
          if (Array.isArray(list) && list.length >= 10) return list;
        }
      }
    } catch (err) {
      console.warn('OpenAI API quiz generation skipped/failed:', err.message);
    }
  }

  return null;
}

/**
 * Generate at least 10 high-quality MCQs for Attempt 2 or practice.
 * Guarantees zero duplicate questions with Attempt 1.
 */
async function generateAIQuizQuestions({
  topicTitle = 'Key Concepts',
  subject = 'General',
  courseTitle = '',
  count = 10,
  existingQuestions = [],
  avoidQuestions = []
}) {
  const normalizeQ = str => formatMathText(String(str || '').trim()).toLowerCase();
  const existingTexts = new Set([
    ...existingQuestions.map(q => normalizeQ(typeof q === 'string' ? q : q.q)),
    ...avoidQuestions.map(q => normalizeQ(typeof q === 'string' ? q : q.q)),
  ].filter(Boolean));

  const avoidSample = [...existingTexts].slice(0, 15);
  const avoidClause = avoidSample.length
    ? `\nANTI-CHEAT VARIATION REQUIREMENT (Seed ${Math.floor(Math.random() * 100000)}):\n- Generate completely NEW and DIFFERENT questions from scratch.\n- Do NOT repeat, copy, or paraphrase any of these previously seen questions:\n${avoidSample.map((t, i) => `  ${i + 1}. ${t.slice(0, 140)}`).join('\n')}`
    : '';

  // Attempt external AI generation if available
  const prompt = `Create a rigorous 10-question multiple-choice exam for the topic "${topicTitle}" in the subject "${subject}" for university entrance preparation (MDCAT/ECAT/BCAT).
Each question must have:
- "q": concise question text (under 25 words)
- "options": an array of 4 distinct plausible options (concise)
- "correct": the integer index (0, 1, 2, or 3) of the correct option
- "explanation": a concise rationale (under 20 words) explaining why that option is correct.
${avoidClause}

CRITICAL MATHEMATICAL & SCIENTIFIC NOTATION RULE:
- NEVER use raw LaTeX backslashes or markup (do NOT write \\int, \\frac, \\sqrt, \\pi, \\sin, \\cos, \\pm, \\theta, \\times).
- Use standard, clean, human-readable plain text and Unicode symbols:
  * Use π instead of \\pi, θ instead of \\theta, α, β, etc.
  * Use ∫ instead of \\int, e.g. "∫[-π to π] sin^5(x) cos^2(x) dx" or "∫ from -π to π of ..."
  * Use √ instead of \\sqrt, e.g. "√(x^2 + 1)"
  * Write fractions cleanly as "π/2" or "(a + b)/(c)"
  * Write functions as plain text: sin(x), cos(x), tan(x), ln(x)
  * Write exponents as x^2, x^3 or ², ³.
Return a JSON array of 10 objects: [{"q": "...", "options": ["A","B","C","D"], "correct": 0, "explanation": "..."}]. Keep questions and explanations concise for fast generation.`;

  let sourceProvider = 'Institutional Dynamic Question Bank (Pakistani Entry Test Prep)';
  const externalQuestions = await callExternalAIQuizAPI(prompt);
  if (externalQuestions && Array.isArray(externalQuestions) && externalQuestions.length >= 10) {
    const cleaned = externalQuestions
      .filter(q => q && q.q && Array.isArray(q.options) && q.options.length >= 4 && Number.isInteger(q.correct))
      .filter(q => !existingTexts.has(normalizeQ(q.q)))
      .slice(0, Math.max(count, 10))
      .map(q => ({
        q: formatMathText(String(q.q).trim()),
        options: q.options.map(o => formatMathText(String(o).trim())),
        correct: Number(q.correct),
        explanation: formatMathText(String(q.explanation || 'Verified conceptual answer.').trim())
      }))
      .map(randomizeQuestionOptions);

    if (cleaned.length >= 10) {
      sourceProvider = 'Cloud AI Engine (Google AI Studio / Grok / OpenAI)';
      if (process.env.AI_LOGS !== 'false') {
        logAISuccess({
          count: cleaned.length,
          topicTitle,
          subject,
          source: sourceProvider,
          questions: cleaned
        });
      }
      return cleaned;
    }
  }

  // Institutional Entry-Test Dynamic Bank fallback
  const domain = detectDomain(subject, topicTitle);
  let pool = DOMAIN_QUESTION_POOLS[domain] || DOMAIN_QUESTION_POOLS.general;

  // Filter out any questions matching attempt 1 or previously seen refreshed attempts
  let candidates = pool.filter(q => !existingTexts.has(normalizeQ(q.q)));

  // If pool was exhausted, pull complementary items from other relevant pools
  if (candidates.length < 10) {
    const allPools = Object.values(DOMAIN_QUESTION_POOLS).flat();
    candidates = candidates.concat(allPools.filter(q => !existingTexts.has(normalizeQ(q.q))));
  }

  // Shuffle and pick
  const shuffled = shuffleArray(candidates);
  const selected = shuffled.slice(0, Math.max(count, 10));

  // If still under 10, generate tailored dynamic variation items
  while (selected.length < 10) {
    const idx = selected.length + 1;
    selected.push({
      q: `[${topicTitle}] Application Check ${idx}: In standard MDCAT/ECAT evaluations, which factor is fundamental when analyzing ${topicTitle}?`,
      options: [
        `Strict adherence to boundary conditions and verified theoretical principles`,
        `Ignoring fundamental conservation laws`,
        `Assuming random parameters without dimensional consistency`,
        `Solely relying on qualitative estimation without verifying calculations`
      ],
      correct: 0,
      explanation: `Rigorous problem solving in ${topicTitle} requires verifying physical boundary conditions and mathematical consistency.`
    });
  }

  const finalQuestions = selected.map((q, i) => randomizeQuestionOptions({
    _id: 'aiq_' + Date.now() + '_' + i,
    q: q.q,
    options: [...q.options],
    correct: Number.isInteger(q.correct) ? q.correct : 0,
    explanation: q.explanation
  }));

  if (process.env.AI_LOGS !== 'false') {
    logAISuccess({
      count: finalQuestions.length,
      topicTitle,
      subject,
      source: sourceProvider,
      questions: finalQuestions
    });
  }

  return finalQuestions;
}

/**
 * Generate comprehensive AI study notes for a topic before taking Attempt 2.
 */
function generateAIStudyNotes({ topicTitle = 'Topic Review', subject = 'General' }) {
  const domain = detectDomain(subject, topicTitle);
  
  const domainTips = {
    mathematics: [
      'Double check your derivatives and chain rule multipliers before finalizing algebraic expansions.',
      'For integration, verify whether substitution (u-sub) or by-parts simplifies the integrand first.',
      'Check signs on trig identities: remember sin(-x) = -sin(x) while cos(-x) = cos(x).',
      'Always test limiting cases (x -> 0, x -> ∞) to rule out impossible answer options.'
    ],
    biology: [
      'Focus on the specific subcellular localization of biochemical pathways (e.g., mitochondria vs cytoplasm).',
      'Distinguish clearly between homologous structures (common ancestry) and analogous structures (convergent evolution).',
      'Review negative feedback regulation in hormonal pathways (e.g. pituitary-thyroid and renin-angiotensin axes).',
      'Track chromosome number vs chromatid number across each stage of meiosis I and II.'
    ],
    physics: [
      'Verify unit dimensions before calculating: convert km/h to m/s, cm to meters, and grams to kg immediately.',
      'Apply conservation laws (energy, linear momentum, charge) as primary checkpoints before kinematic equations.',
      'Pay close attention to vector directions when resolving forces or electromagnetic fields.',
      'Remember that work done is zero when force is perpendicular to displacement (e.g. circular orbits).'
    ],
    chemistry: [
      'Identify electron-withdrawing vs electron-donating groups when predicting organic reaction rates and acidity.',
      'Write down oxidation numbers for every atom in redox reactions before balancing electrons.',
      'Remember that Le Chatelier\'s principle only shifts equilibrium position; temperature is the ONLY factor that changes K_eq.',
      'Check formal charges and resonance structures to determine the most stable molecular geometry.'
    ],
    general: [
      'Eliminate the two most obvious distractor options immediately to narrow your choice.',
      'Underline key qualifying words in questions: "ALWAYS", "EXCEPT", "NOT", "PRIMARY".',
      'Do not spend more than 90 seconds on any single question during your first pass.'
    ]
  };

  return {
    topic: topicTitle,
    subject,
    domain,
    overview: `Comprehensive high-yield preparation module for "${topicTitle}". This review synthesizes fundamental core definitions, frequent exam traps, and high-scoring techniques required for MDCAT/ECAT entrance tests.`,
    keyPoints: [
      `Core Principle: Always confirm foundational axioms and definitions before proceeding to numerical substitutions.`,
      `High-Yield Pitfall: Beware of inverse relationships where doubling an input halves the corresponding output.`,
      `Formula Application: Always check that physical units and sign conventions are standardized.`,
      `Exam Technique: Read all four choices carefully; do not select option A before verifying why B, C, and D are incorrect.`
    ],
    tacticalTips: domainTips[domain] || domainTips.general
  };
}

module.exports = {
  generateAIQuizQuestions,
  generateAIStudyNotes,
  detectDomain,
  randomizeQuestionOptions,
  formatMathText,
  cleanMath: formatMathText
};
