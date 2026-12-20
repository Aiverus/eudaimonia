import type { ComfortBoundaries } from "@/lib/engine";
import type { ForgedBuild } from "./schemas";

interface ArchetypePreset {
  keywords: string[];
  build: ForgedBuild;
}

const PRESETS: ArchetypePreset[] = [
  {
    keywords: [
      "engineer",
      "software",
      "developer",
      "code",
      "coding",
      "cs",
      "computer",
      "ai",
      "tech",
      "app",
      "startup",
      "saas",
      "programmer",
    ],
    build: {
      archetypeClass: "Arcane Engineer",
      archetypeTitle: "Apprentice Forgemaster",
      archetypeBio:
        "You turn raw logic into living systems. Your 5-year path balances relentless technical craft, physical stamina for long builds, and the courage to ship publicly.",
      skills: [
        {
          id: "skill_systems_craft",
          name: "Systems Craft",
          icon: "code",
          description: "Deep programming, architecture, and shipping working software.",
          primaryAttribute: "craft",
          secondaryAttribute: "intellect",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_deep_study",
          name: "Algorithmic Study",
          icon: "book",
          description: "Mastering computer science fundamentals, papers, and tough problems.",
          primaryAttribute: "intellect",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_iron_stamina",
          name: "Iron Stamina",
          icon: "heart",
          description: "Strength training, cardio, and sleep discipline to sustain peak focus.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_guild_voice",
          name: "Public Writing & Demos",
          icon: "megaphone",
          description: "Explaining technical work clearly, networking, and sharing builds.",
          primaryAttribute: "charisma",
          secondaryAttribute: "craft",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_monk_focus",
          name: "Monk Focus",
          icon: "flame",
          description: "Phone-free deep work blocks and resisting cheap dopamine.",
          primaryAttribute: "willpower",
          secondaryAttribute: "intellect",
          decayGraceDays: 2,
          chapterIndex: 2,
        },
      ],
      chapters: [
        {
          index: 1,
          yearHorizon: 1,
          title: "The Iron Foundation",
          subtitle: "Year 1 • Arc I (90 Days)",
          theme: "Daily shipping & unbroken focus habits",
          milestoneSummary: "Ship 1 deployed full-stack product and establish a 4x/week training rhythm.",
          durationDays: 90,
          bossTitle: "Deploy Your First Flagship Build",
          bossDescription:
            "Ship a live, documented project used by real people with a public write-up or demo video.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Tempering the Blade",
          subtitle: "Year 1 • Arc II (90 Days)",
          theme: "Technical depth & public proof of work",
          milestoneSummary: "Master core CS internals, publish 6 technical notes, and pass mock interviews.",
          durationDays: 90,
          bossTitle: "Conquer the Technical Gauntlet",
          bossDescription:
            "Complete 5 timed mock technical interviews or open-source PRs with thorough post-mortems.",
          bossSkillId: "skill_deep_study",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "The Guild Apprenticeship",
          subtitle: "Year 2 • Mastery Arc",
          theme: "Real-world impact & engineering rigor",
          milestoneSummary: "Own production features in an internship, lab, or growing indie product.",
          durationDays: 180,
          bossTitle: "Own a Production System End-to-End",
          bossDescription:
            "Architect, ship, and measure a meaningful system serving real users with reliability metrics.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Architect of Scale",
          subtitle: "Year 3 • Specialization",
          theme: "High-leverage expertise & mentorship",
          milestoneSummary: "Become the go-to builder in your chosen domain while sustaining elite fitness.",
          durationDays: 180,
          bossTitle: "Lead a Complex Cross-Team Launch",
          bossDescription:
            "Drive a high-stakes technical milestone from design doc to launch and mentor newer builders.",
          bossSkillId: "skill_guild_voice",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Sovereign Craft",
          subtitle: "Year 4 • Independence",
          theme: "Financial runway & signature creations",
          milestoneSummary: "Build strong financial discipline and a portfolio of enduring work.",
          durationDays: 180,
          bossTitle: "Publish a Signature Creation",
          bossDescription:
            "Launch an original product, research artifact, or revenue-generating tool with staying power.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Eudaimonia: Master Builder",
          subtitle: "Year 5 • Capstone Horizon",
          theme: "Living the 5-year vision with calm mastery",
          milestoneSummary: "Embody technical excellence, strong health, and generous leadership.",
          durationDays: 180,
          bossTitle: "The Five-Year Oath Fulfilled",
          bossDescription:
            "Complete your 5-year capstone reflection with verifiable proof across craft, body, and character.",
          bossSkillId: "skill_monk_focus",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_eng_1",
          title: "60m Phone-Free Deep Build",
          description: "Write code or build directly toward your active project without tab-switching.",
          skillId: "skill_systems_craft",
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_eng_2",
          title: "30m Deliberate Technical Study",
          description: "Work through challenging concepts, algorithms, or documentation and summarize in your own words.",
          skillId: "skill_deep_study",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_eng_3",
          title: "35m Physical Conditioning",
          description: "Lift, run, or train deliberately to keep your mind sharp and body resilient.",
          skillId: "skill_iron_stamina",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Publish One Weekly Build Log",
        description:
          "Write a concise summary of what you built, broke, and learned this week and share it with a peer or online.",
        skillId: "skill_guild_voice",
        xpReward: 110,
      },
    },
  },
  {
    keywords: [
      "founder",
      "business",
      "entrepreneur",
      "company",
      "million",
      "agency",
      "finance",
      "invest",
      "wealth",
      "leader",
      "ceo",
      "sales",
      "marketing",
    ],
    build: {
      archetypeClass: "Guild Founder",
      archetypeTitle: "Venture Pathfinder",
      archetypeBio:
        "You are forging a life of agency, ownership, and high-trust leadership. Your build pairs sharp commercial craft with persuasive voice and unshakeable daily execution.",
      skills: [
        {
          id: "skill_venture_craft",
          name: "Venture Execution",
          icon: "compass",
          description: "Shipping offers, validating customer problems, and iterating fast.",
          primaryAttribute: "craft",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_persuasion",
          name: "Rhetoric & Outreach",
          icon: "megaphone",
          description: "Cold outreach, pitching clearly, listening deeply, and building alliances.",
          primaryAttribute: "charisma",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_strategy",
          name: "Strategic Finance",
          icon: "book",
          description: "Studying markets, unit economics, personal budgeting, and decision models.",
          primaryAttribute: "intellect",
          secondaryAttribute: "craft",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_vitality",
          name: "Commander Vitality",
          icon: "heart",
          description: "Energy management, strength training, and disciplined sleep.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_grit",
          name: "Stoic Composure",
          icon: "shield",
          description: "Handling rejection without flinching and honoring hard commitments.",
          primaryAttribute: "willpower",
          secondaryAttribute: "charisma",
          decayGraceDays: 2,
          chapterIndex: 2,
        },
      ],
      chapters: [
        {
          index: 1,
          yearHorizon: 1,
          title: "First Coin & Proof",
          subtitle: "Year 1 • Arc I (90 Days)",
          theme: "Talk to real users and earn first proof of value",
          milestoneSummary: "Conduct 30 customer conversations and ship a validated offer or service.",
          durationDays: 90,
          bossTitle: "Close Your First Real Value Exchange",
          bossDescription:
            "Deliver a paid service, validated MVP, or measurable client win with testimonial proof.",
          bossSkillId: "skill_venture_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "The Outreach Engine",
          subtitle: "Year 1 • Arc II (90 Days)",
          theme: "Repeatable distribution & financial discipline",
          milestoneSummary: "Build a consistent outreach/content pipeline and track every dollar.",
          durationDays: 90,
          bossTitle: "100 Rejection-Proof Conversations",
          bossDescription:
            "Log 100 genuine outreach/discovery conversations and synthesize the top 5 market lessons.",
          bossSkillId: "skill_persuasion",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Repeatable Systems",
          subtitle: "Year 2 • Operational Scale",
          theme: "Turn hustle into durable systems",
          milestoneSummary: "Establish predictable monthly revenue or high-impact operator credentials.",
          durationDays: 180,
          bossTitle: "Build a Self-Sustaining Pipeline",
          bossDescription:
            "Document and operate a repeatable acquisition and delivery playbook over 3 consecutive months.",
          bossSkillId: "skill_strategy",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Leading the Guild",
          subtitle: "Year 3 • Leverage & Team",
          theme: "Recruit collaborators and multiply output",
          milestoneSummary: "Lead a small team or high-trust partnership while protecting deep work.",
          durationDays: 180,
          bossTitle: "Lead a Team Milestone to Market",
          bossDescription:
            "Deliver a major project coordinated across collaborators with clear metrics and retrospective.",
          bossSkillId: "skill_persuasion",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Compounding Capital",
          subtitle: "Year 4 • Asset Building",
          theme: "Long-term assets & resilience",
          milestoneSummary: "Build savings runway, durable brand trust, and strategic optionality.",
          durationDays: 180,
          bossTitle: "Establish 12-Month Sovereign Runway",
          bossDescription:
            "Verify financial discipline with a documented balance sheet and long-term capital plan.",
          bossSkillId: "skill_strategy",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Eudaimonia: Sovereign Founder",
          subtitle: "Year 5 • Capstone Horizon",
          theme: "Purposeful enterprise & balanced strength",
          milestoneSummary: "Operate a thriving venture without sacrificing health or integrity.",
          durationDays: 180,
          bossTitle: "The Five-Year Guild Charter",
          bossDescription:
            "Audit your 5-year transformation across enterprise impact, vitality, and leadership.",
          bossSkillId: "skill_grit",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_fnd_1",
          title: "60m Needle-Moving Venture Block",
          description: "Build product, refine offers, or complete the highest-leverage task before checking feeds.",
          skillId: "skill_venture_craft",
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_fnd_2",
          title: "3 Meaningful Outreach Messages",
          description: "Reach out to customers, mentors, or peers with real curiosity and zero fluff.",
          skillId: "skill_persuasion",
          xpReward: 45,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_fnd_3",
          title: "35m Strength & Cardio",
          description: "Train your body deliberately so your energy outlasts stress.",
          skillId: "skill_vitality",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Weekly Strategy & Money Audit",
        description:
          "Review your spending, experiments, and top 3 lessons from conversations this week.",
        skillId: "skill_strategy",
        xpReward: 110,
      },
    },
  },
  {
    keywords: [
      "doctor",
      "med",
      "medical",
      "law",
      "research",
      "phd",
      "scientist",
      "academic",
      "professor",
      "degree",
      "gpa",
      "exam",
      "scholar",
      "study",
      "university",
    ],
    build: {
      archetypeClass: "Iron Scholar",
      archetypeTitle: "Keepers' Initiate",
      archetypeBio:
        "You pursue deep mastery where others skim the surface. Your build blends rigorous daily recall, clear synthesis, and physical durability for demanding academic seasons.",
      skills: [
        {
          id: "skill_active_recall",
          name: "Deep Study & Recall",
          icon: "book",
          description: "Active recall, spaced repetition, and solving hard problem sets without shortcuts.",
          primaryAttribute: "intellect",
          secondaryAttribute: "willpower",
          decayGraceDays: 2,
          chapterIndex: 1,
        },
        {
          id: "skill_synthesis",
          name: "Research & Writing",
          icon: "scroll",
          description: "Synthesizing literature, drafting clear arguments, and lab/analytical craft.",
          primaryAttribute: "craft",
          secondaryAttribute: "intellect",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_endurance",
          name: "Scholar's Endurance",
          icon: "heart",
          description: "Sleep hygiene, movement, and stress recovery to prevent burnout.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_discourse",
          name: "Seminar & Mentorship",
          icon: "megaphone",
          description: "Speaking up in seminars, office hours, and presenting findings with clarity.",
          primaryAttribute: "charisma",
          secondaryAttribute: "intellect",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_ascetic",
          name: "Monastic Discipline",
          icon: "flame",
          description: "Consistent daily routines even when motivation disappears.",
          primaryAttribute: "willpower",
          secondaryAttribute: "vitality",
          decayGraceDays: 2,
          chapterIndex: 2,
        },
      ],
      chapters: [
        {
          index: 1,
          yearHorizon: 1,
          title: "The Study Citadel",
          subtitle: "Year 1 • Arc I (90 Days)",
          theme: "Eliminate cramming through daily recall",
          milestoneSummary: "Run a zero-cramming term with daily active recall and structured notes.",
          durationDays: 90,
          bossTitle: "Conquer the Term Without Cramming",
          bossDescription:
            "Complete major exams/papers with documented weekly review logs and post-exam analysis.",
          bossSkillId: "skill_active_recall",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Entering the Lab",
          subtitle: "Year 1 • Arc II (90 Days)",
          theme: "Move from consumer to contributor",
          milestoneSummary: "Join a research group, shadow practitioners, or author an independent paper.",
          durationDays: 90,
          bossTitle: "Deliver an Original Research Brief",
          bossDescription:
            "Produce a rigorous literature synthesis or original experiment reviewed by a mentor.",
          bossSkillId: "skill_synthesis",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "The Crucible Exams",
          subtitle: "Year 2 • Qualification Arc",
          theme: "High-stakes preparation with calm nerves",
          milestoneSummary: "Prepare systematically for entrance/qualifying exams and competitive placements.",
          durationDays: 180,
          bossTitle: "Clear Your Qualifying Milestone",
          bossDescription:
            "Achieve your target score or placement backed by months of tracked practice logs.",
          bossSkillId: "skill_active_recall",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Applied Mastery",
          subtitle: "Year 3 • Fieldwork & Practice",
          theme: "Translate theory into real-world skill",
          milestoneSummary: "Excel in clinical, lab, or specialized professional rotations.",
          durationDays: 180,
          bossTitle: "Present Work to Your Peer Community",
          bossDescription:
            "Deliver a public talk, poster, or capstone defense with documented peer feedback.",
          bossSkillId: "skill_discourse",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Author of Knowledge",
          subtitle: "Year 4 • Original Contribution",
          theme: "Publish, teach, and refine your craft",
          milestoneSummary: "Contribute durable work and mentor younger students.",
          durationDays: 180,
          bossTitle: "Complete a Major Thesis or Publication",
          bossDescription:
            "Submit a peer-ready paper, thesis chapter, or rigorous portfolio capstone.",
          bossSkillId: "skill_synthesis",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Eudaimonia: Master Scholar",
          subtitle: "Year 5 • Capstone Horizon",
          theme: "Wisdom paired with vigor and service",
          milestoneSummary: "Step into your profession with deep mastery and grounded habits.",
          durationDays: 180,
          bossTitle: "The Five-Year Scholar's Crown",
          bossDescription:
            "Verify your 5-year journey from Day 1 initiate to disciplined practitioner.",
          bossSkillId: "skill_ascetic",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_sch_1",
          title: "50m Active Recall Block",
          description: "Close notes and test yourself on core concepts, flashcards, or hard problems.",
          skillId: "skill_active_recall",
          xpReward: 50,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_sch_2",
          title: "30m Synthesis & Writing",
          description: "Summarize one chapter/paper in clean original prose or refine an assignment.",
          skillId: "skill_synthesis",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_sch_3",
          title: "30m Movement & Sleep Oath",
          description: "Exercise deliberately and wind down screens 30 minutes before bed.",
          skillId: "skill_endurance",
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Attend Office Hours or Teach One Concept",
        description:
          "Ask a sharp question in office hours or explain a tough topic aloud to a classmate.",
        skillId: "skill_discourse",
        xpReward: 105,
      },
    },
  },
  {
    keywords: [
      "artist",
      "design",
      "designer",
      "writer",
      "author",
      "music",
      "film",
      "creative",
      "youtube",
      "content",
      "story",
      "illustrator",
      "game",
    ],
    build: {
      archetypeClass: "Wandering Artisan",
      archetypeTitle: "Guild Sketcher",
      archetypeBio:
        "You forge meaning through creative craft — turning raw taste into finished, published works through daily studio discipline rather than waiting for inspiration.",
      skills: [
        {
          id: "skill_studio_craft",
          name: "Studio Craft",
          icon: "sparkles",
          description: "Daily deliberate creation — drafting, designing, composing, or animating.",
          primaryAttribute: "craft",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_taste_study",
          name: "Masterwork Study",
          icon: "book",
          description: "Deconstructing great works, theory, and technical fundamentals.",
          primaryAttribute: "intellect",
          secondaryAttribute: "craft",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_publishing",
          name: "Public Courage",
          icon: "megaphone",
          description: "Shipping finished pieces into the world and welcoming critique.",
          primaryAttribute: "charisma",
          secondaryAttribute: "willpower",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_body",
          name: "Creative Vitality",
          icon: "heart",
          description: "Walks, strength, and posture care that fuel long-term creative stamina.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_finish",
          name: "Finisher's Will",
          icon: "flame",
          description: "Pushing through the messy middle to finish what you start.",
          primaryAttribute: "willpower",
          secondaryAttribute: "craft",
          decayGraceDays: 2,
          chapterIndex: 2,
        },
      ],
      chapters: [
        {
          index: 1,
          yearHorizon: 1,
          title: "The Daily Studio",
          subtitle: "Year 1 • Arc I (90 Days)",
          theme: "Volume & showing up without waiting for the muse",
          milestoneSummary: "Complete 60+ studio sessions and publish 6 finished short works.",
          durationDays: 90,
          bossTitle: "Curate & Publish Your First Portfolio Folio",
          bossDescription:
            "Release a cohesive collection of finished pieces publicly with behind-the-scenes notes.",
          bossSkillId: "skill_studio_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Voice & Critique",
          subtitle: "Year 1 • Arc II (90 Days)",
          theme: "Sharpening technical fundamentals through critique",
          milestoneSummary: "Seek real feedback from peers/mentors and level up weak fundamentals.",
          durationDays: 90,
          bossTitle: "Ship a Collaborative or Commissioned Piece",
          bossDescription:
            "Finish a piece with external standards, deadlines, and documented critique revisions.",
          bossSkillId: "skill_publishing",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "The Signature Series",
          subtitle: "Year 2 • Distinct Style",
          theme: "Build a recognizable body of work",
          milestoneSummary: "Produce a recurring series that attracts a dedicated audience or clients.",
          durationDays: 180,
          bossTitle: "Complete a 12-Part Signature Series",
          bossDescription:
            "Deliver a complete themed series from concept to polished final release.",
          bossSkillId: "skill_studio_craft",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Artisan's Livelihood",
          subtitle: "Year 3 • Sustainable Craft",
          theme: "Turn craft into resilient income and reputation",
          milestoneSummary: "Land steady creative work, studio role, or audience-backed independence.",
          durationDays: 180,
          bossTitle: "Launch a Flagship Commercial Release",
          bossDescription:
            "Release a paid, exhibited, or studio-grade project with real audience reception.",
          bossSkillId: "skill_publishing",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Mastery of Medium",
          subtitle: "Year 4 • Ambition",
          theme: "Tackle a work you couldn't have made at Year 1",
          milestoneSummary: "Push creative boundaries with a large-scale original work.",
          durationDays: 180,
          bossTitle: "Finish Your Magnum Opus Draft",
          bossDescription:
            "Complete an ambitious long-form creative project and document the full process.",
          bossSkillId: "skill_finish",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Eudaimonia: Master Artisan",
          subtitle: "Year 5 • Capstone Horizon",
          theme: "Enduring creative voice & disciplined life",
          milestoneSummary: "Live as a prolific, grounded creator mentoring the next generation.",
          durationDays: 180,
          bossTitle: "The Five-Year Retrospective Exhibition",
          bossDescription:
            "Compare your Year 1 sketches with your Year 5 mastery in a public showcase.",
          bossSkillId: "skill_studio_craft",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_art_1",
          title: "45m Uninterrupted Studio Creation",
          description: "Make something tangible before consuming anyone else's feed.",
          skillId: "skill_studio_craft",
          xpReward: 50,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_art_2",
          title: "25m Fundamental Drill & Study",
          description: "Practice one specific craft fundamental or dissect a masterwork.",
          skillId: "skill_taste_study",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_art_3",
          title: "30m Walk or Strength Session",
          description: "Move outdoors without screens to clear your head and build stamina.",
          skillId: "skill_body",
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Ship One Finished Piece Publicly",
        description:
          "Publish a finished work (no matter how imperfect) and ask one respected peer for critique.",
        skillId: "skill_publishing",
        xpReward: 115,
      },
    },
  },
];

const DEFAULT_POLYMATH_BUILD: ForgedBuild = {
  archetypeClass: "Vanguard Polymath",
  archetypeTitle: "Oathbound Seeker",
  archetypeBio:
    "You are forging a disciplined, well-rounded life from the ground up — sharpening mind, body, craft, and social courage step by deliberate step toward your 5-year horizon.",
  skills: [
    {
      id: "skill_core_craft",
      name: "Core Craft",
      icon: "hammer",
      description: "Focused skill-building toward your primary 5-year career or calling.",
      primaryAttribute: "craft",
      secondaryAttribute: "intellect",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_vitality_forge",
      name: "Physical Forging",
      icon: "heart",
      description: "Consistent training, nutrition, and sleep discipline.",
      primaryAttribute: "vitality",
      secondaryAttribute: "willpower",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_mind_library",
      name: "Deep Reading & Study",
      icon: "book",
      description: "Reading challenging books, taking structured notes, and sharpening judgment.",
      primaryAttribute: "intellect",
      secondaryAttribute: "craft",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_social_courage",
      name: "Voice & Relationships",
      icon: "megaphone",
      description: "Initiating honest conversations, networking, and showing up for your people.",
      primaryAttribute: "charisma",
      secondaryAttribute: "willpower",
      decayGraceDays: 4,
      chapterIndex: 1,
    },
    {
      id: "skill_iron_routine",
      name: "Iron Routine",
      icon: "flame",
      description: "Keeping promises to yourself when comfort tries to negotiate.",
      primaryAttribute: "willpower",
      secondaryAttribute: "vitality",
      decayGraceDays: 2,
      chapterIndex: 2,
    },
  ],
  chapters: [
    {
      index: 1,
      yearHorizon: 1,
      title: "Breaking the Drift",
      subtitle: "Year 1 • Arc I (90 Days)",
      theme: "Replace chaos with non-negotiable daily anchors",
      milestoneSummary: "Lock in consistent sleep, training, and 1 hour/day of deliberate craft.",
      durationDays: 90,
      bossTitle: "Complete Your 90-Day Proof Project",
      bossDescription:
        "Finish one tangible milestone aligned with your 5-year vision and archive verifiable proof.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 2,
      yearHorizon: 1,
      title: "Building Momentum",
      subtitle: "Year 1 • Arc II (90 Days)",
      theme: "Raise the bar & step outside comfort zones",
      milestoneSummary: "Double your weekly deep work output and achieve a measurable physical benchmark.",
      durationDays: 90,
      bossTitle: "Hit Your First Physical & Craft Benchmark",
      bossDescription:
        "Document a concrete personal record in fitness alongside a major portfolio or academic win.",
      bossSkillId: "skill_vitality_forge",
    },
    {
      index: 3,
      yearHorizon: 2,
      title: "Depth Over Noise",
      subtitle: "Year 2 • Focus Arc",
      theme: "Commit to mastery in your primary domain",
      milestoneSummary: "Build undeniable competence and surround yourself with ambitious peers.",
      durationDays: 180,
      bossTitle: "Earn External Proof of Competence",
      bossDescription:
        "Secure an internship, promotion, client roster, or published milestone verified by peers.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 4,
      yearHorizon: 3,
      title: "High-Agency Living",
      subtitle: "Year 3 • Expansion",
      theme: "Lead projects, stabilize finances, widen impact",
      milestoneSummary: "Take ownership over big outcomes and mentor someone two steps behind you.",
      durationDays: 180,
      bossTitle: "Lead an Ambitious Initiative",
      bossDescription:
        "Plan and execute a high-agency project from zero to completion with measurable results.",
      bossSkillId: "skill_social_courage",
    },
    {
      index: 5,
      yearHorizon: 4,
      title: "The Compounding Years",
      subtitle: "Year 4 • Resilience",
      theme: "Turn habits into identity",
      milestoneSummary: "Enjoy the compounding returns of health, craft, and reputation.",
      durationDays: 180,
      bossTitle: "Complete an Endurance & Craft Trial",
      bossDescription:
        "Conquer a major personal challenge (e.g., race, major launch, or advanced credential).",
      bossSkillId: "skill_iron_routine",
    },
    {
      index: 6,
      yearHorizon: 5,
      title: "Eudaimonia: Flourishing Self",
      subtitle: "Year 5 • Capstone Horizon",
      theme: "Becoming the person you envisioned on Day 1",
      milestoneSummary: "Stand face-to-face with your Day 1 Oath and measure the transformation.",
      durationDays: 180,
      bossTitle: "The Five-Year Vision Fulfilled",
      bossDescription:
        "Complete your 5-year Growth Log review with proof across all 5 Core Attributes.",
      bossSkillId: "skill_core_craft",
    },
  ],
  dailyTemplates: [
    {
      id: "tpl_poly_1",
      title: "60m Deep Craft Session",
      description: "Work phone-free on the single skill that moves your 5-year vision forward most.",
      skillId: "skill_core_craft",
      xpReward: 55,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_2",
      title: "35m Physical Training",
      description: "Strength, running, or intense mobility — no skipping when tired.",
      skillId: "skill_vitality_forge",
      xpReward: 40,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_3",
      title: "25m Deliberate Reading & Notes",
      description: "Read non-fiction or study material and write 2 bullet takeaways.",
      skillId: "skill_mind_library",
      xpReward: 35,
      difficulty: "easy",
      chapterIndex: 1,
    },
  ],
  weeklyChallenge: {
    title: "One Uncomfortable Social Step",
    description:
      "Reach out to someone you admire, attend a meetup/club, or have a brave honest conversation.",
    skillId: "skill_social_courage",
    xpReward: 110,
  },
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  return new RegExp(`\\b${escapeRegExp(keyword)}\\b`, "i").test(haystack);
}

export function generateFallbackBuild(vision5Yr: string, currentBaseline: string): ForgedBuild {
  const haystack = `${vision5Yr} ${currentBaseline}`;
  let bestPreset: ArchetypePreset | null = null;
  let bestScore = 0;

  for (const preset of PRESETS) {
    const score = preset.keywords.reduce(
      (acc, kw) => (matchesKeyword(haystack, kw) ? acc + 1 : acc),
      0
    );
    if (score > bestScore) {
      bestScore = score;
      bestPreset = preset;
    }
  }

  return structuredClone(bestPreset && bestScore > 0 ? bestPreset.build : DEFAULT_POLYMATH_BUILD);
}

export function generateFallbackPunishment(params: {
  missedQuestTitles: string[];
  missedSkillName: string;
  comfortBoundaries: ComfortBoundaries;
}) {
  const { missedSkillName, comfortBoundaries } = params;
  const mins =
    comfortBoundaries.intensity === "spartan"
      ? 90
      : comfortBoundaries.intensity === "demanding"
      ? 60
      : 45;

  const candidates: Array<{
    category: "focus" | "physical" | "social";
    title: string;
    description: string;
    rationale: string;
  }> = [
    {
      category: "focus",
      title: `The ${mins}-Minute Iron Focus Trial`,
      description: `Place your phone in another room and complete ${mins} unbroken minutes on ${missedSkillName}. Produce a concrete artifact or written summary as proof.`,
      rationale: "Rebuilds deep-work tolerance immediately after a missed commitment.",
    },
    {
      category: "physical",
      title: "Trial of the Cold Dawn",
      description: `Complete a ${
        comfortBoundaries.intensity === "spartan" ? "35" : "25"
      }-minute outdoor run or bodyweight circuit with zero headphones, followed by 15 minutes reviewing ${missedSkillName}.`,
      rationale: "Uses physical discomfort to snap out of inertia and reclaim momentum.",
    },
    {
      category: "social",
      title: "Trial of Public Accountability",
      description: `Message a trusted peer, classmate, or mentor explaining what you're building in ${missedSkillName}, ask one specific question, and share your next 48-hour commitment.`,
      rationale: "Breaks isolation and uses real social courage to reinforce your oath.",
    },
  ];

  const allowed = candidates.filter((c) => comfortBoundaries[c.category]);
  const pool = allowed.length > 0 ? allowed : [candidates[0]];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  return pick;
}

export function generateFallbackCampfireVerdict(params: {
  archetypeClass: string;
  dayStatus: "disciplined" | "partial" | "missed" | "inn_rest";
  completedCount: number;
  missedCount: number;
  streak: number;
}): string {
  if (params.dayStatus === "inn_rest") {
    return `The lantern burns low tonight, ${params.archetypeClass}. Rest well at the Inn — tomorrow the forge reignites.`;
  }
  if (params.dayStatus === "disciplined") {
    return `Oath honored (${params.completedCount} quests sealed, ${params.streak}-day streak). Every quiet night of discipline widens the gap between who you were and who you are becoming.`;
  }
  if (params.dayStatus === "partial") {
    return `Half-kept oaths still crack the blade (${params.missedCount} missed). Face your Punishment Trial head-on tomorrow — discomfort is the tax of real growth.`;
  }
  return `The hearth went cold tonight. No shame, no excuses — clear your Punishment Trial with proof tomorrow and reclaim your streak.`;
}
