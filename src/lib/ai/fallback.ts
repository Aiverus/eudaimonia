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
      archetypeClass: "Software & Systems Builder",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio:
        "You turn ideas into working software and reliable systems. Your 5-year path balances consistent building, physical energy for long sessions, and sharing your work clearly.",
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
          name: "Problem Solving & CS",
          icon: "book",
          description: "Learning computer science fundamentals, technical docs, and tough problems.",
          primaryAttribute: "intellect",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_iron_stamina",
          name: "Physical Stamina",
          icon: "heart",
          description: "Strength training, cardio, and sleep habits that sustain steady focus.",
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
          name: "Deep Focus",
          icon: "flame",
          description: "Phone-free focus sessions and cutting out daily distractions.",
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
          title: "Core Building Habits",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Daily shipping & steady focus habits",
          milestoneSummary: "Ship 1 deployed full-stack product and establish a 4x/week training rhythm.",
          durationDays: 90,
          bossTitle: "Ship Your First Live Project",
          bossDescription:
            "Ship a live, documented project used by real people with a public write-up or demo video.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Technical Depth",
          subtitle: "Year 1 • Chapter 2 (90 Days)",
          theme: "Technical depth & public proof of work",
          milestoneSummary: "Master core CS internals, publish 6 technical notes, and pass mock interviews.",
          durationDays: 90,
          bossTitle: "Complete 5 Technical Projects or Mock Interviews",
          bossDescription:
            "Complete 5 timed mock technical interviews or open-source PRs with short lessons learned.",
          bossSkillId: "skill_deep_study",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Real-World Production",
          subtitle: "Year 2 • Growth Chapter",
          theme: "Real-world impact & engineering rigor",
          milestoneSummary: "Own production features in an internship, lab, or growing indie product.",
          durationDays: 180,
          bossTitle: "Own a Live System End-to-End",
          bossDescription:
            "Design, ship, and measure a meaningful system serving real users with reliability metrics.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Systems & Mentorship",
          subtitle: "Year 3 • Specialization",
          theme: "High-leverage expertise & mentorship",
          milestoneSummary: "Become a go-to builder in your chosen field while staying consistently fit.",
          durationDays: 180,
          bossTitle: "Lead a Major Technical Launch",
          bossDescription:
            "Drive a high-stakes technical milestone from design doc to launch and mentor newer builders.",
          bossSkillId: "skill_guild_voice",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Independent Craft",
          subtitle: "Year 4 • Independence",
          theme: "Financial runway & signature creations",
          milestoneSummary: "Build strong financial discipline and a portfolio of enduring work.",
          durationDays: 180,
          bossTitle: "Launch an Enduring Original Tool",
          bossDescription:
            "Launch an original product, research artifact, or revenue-generating tool with staying power.",
          bossSkillId: "skill_systems_craft",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Five-Year Mastery",
          subtitle: "Year 5 • Capstone Chapter",
          theme: "Living your 5-year vision with steady skill",
          milestoneSummary: "Embody technical excellence, strong health, and generous leadership.",
          durationDays: 180,
          bossTitle: "Complete Your Five-Year Builder Milestone",
          bossDescription:
            "Complete your 5-year reflection with real proof across craft, health, and personal growth.",
          bossSkillId: "skill_monk_focus",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_eng_1",
          title: "60m Phone-Free Building Session",
          description: "Write code or build directly toward your active project for 60 minutes without switching tabs.",
          skillId: "skill_systems_craft",
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_eng_2",
          title: "30m Focused Technical Study",
          description: "Spend 30 minutes working through algorithms, concepts, or documentation and summarize what you learned.",
          skillId: "skill_deep_study",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_eng_3",
          title: "35m Workout or Run",
          description: "Spend 35 minutes lifting, running, or exercising to keep your energy steady and mind clear.",
          skillId: "skill_iron_stamina",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Publish One Weekly Progress Note",
        description:
          "Write a short summary of what you built, fixed, and learned this week and share it with a peer or online.",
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
      archetypeClass: "Independent Founder",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio:
        "You are building a life of independence, ownership, and trustworthy leadership. Your path pairs practical product execution with clear communication and steady daily action.",
      skills: [
        {
          id: "skill_venture_craft",
          name: "Product & Offer Execution",
          icon: "compass",
          description: "Shipping offers, testing customer problems, and iterating quickly.",
          primaryAttribute: "craft",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_persuasion",
          name: "Clear Communication & Outreach",
          icon: "megaphone",
          description: "Reaching out thoughtfully, pitching clearly, listening well, and building trust.",
          primaryAttribute: "charisma",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_strategy",
          name: "Practical Finance & Strategy",
          icon: "book",
          description: "Studying markets, unit economics, personal budgeting, and sound decisions.",
          primaryAttribute: "intellect",
          secondaryAttribute: "craft",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_vitality",
          name: "Energy & Fitness",
          icon: "heart",
          description: "Managing daily energy, strength training, and consistent sleep.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_grit",
          name: "Steady Follow-Through",
          icon: "shield",
          description: "Handling rejection calmly and finishing what you commit to.",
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
          title: "First Proof of Value",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Talk to real users and earn first proof of value",
          milestoneSummary: "Hold 30 customer conversations and ship a validated offer or service.",
          durationDays: 90,
          bossTitle: "Deliver Your First Validated Offer",
          bossDescription:
            "Deliver a paid service, tested MVP, or measurable client win with real feedback.",
          bossSkillId: "skill_venture_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Consistent Outreach",
          subtitle: "Year 1 • Chapter 2 (90 Days)",
          theme: "Repeatable outreach & financial discipline",
          milestoneSummary: "Build a steady outreach or content routine and track every dollar.",
          durationDays: 90,
          bossTitle: "Complete 100 Customer Conversations",
          bossDescription:
            "Log 100 real outreach or discovery conversations and summarize your top 5 market lessons.",
          bossSkillId: "skill_persuasion",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Repeatable Systems",
          subtitle: "Year 2 • Growth Chapter",
          theme: "Turn hard effort into repeatable systems",
          milestoneSummary: "Establish predictable monthly revenue or strong operator experience.",
          durationDays: 180,
          bossTitle: "Run a Steady 3-Month Pipeline",
          bossDescription:
            "Document and run a repeatable acquisition and delivery workflow for 3 consecutive months.",
          bossSkillId: "skill_strategy",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Team & Collaboration",
          subtitle: "Year 3 • Leverage & Team",
          theme: "Work with great collaborators and multiply output",
          milestoneSummary: "Lead a small team or trusted partnership while protecting focused work.",
          durationDays: 180,
          bossTitle: "Lead a Collaborative Launch",
          bossDescription:
            "Deliver a major project with collaborators, clear goals, and a honest wrap-up review.",
          bossSkillId: "skill_persuasion",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Financial Resilience",
          subtitle: "Year 4 • Asset Building",
          theme: "Long-term assets & stability",
          milestoneSummary: "Build savings runway, strong trust, and strategic flexibility.",
          durationDays: 180,
          bossTitle: "Build a 12-Month Runway Plan",
          bossDescription:
            "Verify financial discipline with a clear balance sheet and long-term savings plan.",
          bossSkillId: "skill_strategy",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Five-Year Independence",
          subtitle: "Year 5 • Capstone Chapter",
          theme: "Purposeful business & balanced health",
          milestoneSummary: "Run a thriving venture without sacrificing health or integrity.",
          durationDays: 180,
          bossTitle: "Complete Your Five-Year Founder Milestone",
          bossDescription:
            "Review your 5-year journey across business impact, health, and leadership.",
          bossSkillId: "skill_grit",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_fnd_1",
          title: "60m Main Business Work Session",
          description: "Spend 60 minutes building your product, improving offers, or finishing your top priority before checking social media.",
          skillId: "skill_venture_craft",
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_fnd_2",
          title: "Send 3 Thoughtful Outreach Messages",
          description: "Message 3 customers, mentors, or peers with genuine curiosity and a clear reason for reaching out.",
          skillId: "skill_persuasion",
          xpReward: 45,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_fnd_3",
          title: "35m Strength & Cardio Workout",
          description: "Spend 35 minutes training your body so your energy stays strong all week.",
          skillId: "skill_vitality",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Weekly Strategy & Money Review",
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
      archetypeClass: "Research & Study Focus",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio:
        "You aim for deep understanding where others skim the surface. Your path blends daily recall practice, clear writing, and steady energy habits for demanding semesters.",
      skills: [
        {
          id: "skill_active_recall",
          name: "Deep Study & Recall",
          icon: "book",
          description: "Testing yourself from memory, spaced review, and working through tough problems.",
          primaryAttribute: "intellect",
          secondaryAttribute: "willpower",
          decayGraceDays: 2,
          chapterIndex: 1,
        },
        {
          id: "skill_synthesis",
          name: "Research & Writing",
          icon: "scroll",
          description: "Summarizing papers, writing clear arguments, and careful analytical work.",
          primaryAttribute: "craft",
          secondaryAttribute: "intellect",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_endurance",
          name: "Energy & Sleep Habits",
          icon: "heart",
          description: "Consistent sleep, movement, and stress recovery to prevent burnout.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_discourse",
          name: "Presentations & Mentorship",
          icon: "megaphone",
          description: "Speaking up in class, visiting office hours, and presenting ideas clearly.",
          primaryAttribute: "charisma",
          secondaryAttribute: "intellect",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_ascetic",
          name: "Daily Consistency",
          icon: "flame",
          description: "Keeping a steady daily study routine even when motivation dips.",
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
          title: "Zero-Cramming Study Habits",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Replace cramming with steady daily recall",
          milestoneSummary: "Finish a term without cramming by using daily recall and organized notes.",
          durationDays: 90,
          bossTitle: "Finish the Term Without Cramming",
          bossDescription:
            "Complete major exams or papers with weekly review notes and a short reflection afterward.",
          bossSkillId: "skill_active_recall",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Hands-On Research",
          subtitle: "Year 1 • Chapter 2 (90 Days)",
          theme: "Move from reading to contributing",
          milestoneSummary: "Join a research group, shadow professionals, or write an independent paper.",
          durationDays: 90,
          bossTitle: "Complete a Mentor-Reviewed Research Brief",
          bossDescription:
            "Write a clear literature summary or small experiment reviewed by a professor or mentor.",
          bossSkillId: "skill_synthesis",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Major Exam Readiness",
          subtitle: "Year 2 • Growth Chapter",
          theme: "Calm, structured preparation for big exams",
          milestoneSummary: "Prepare step by step for entrance or qualifying exams and applications.",
          durationDays: 180,
          bossTitle: "Reach Your Target Qualifying Milestone",
          bossDescription:
            "Hit your target score or placement backed by months of consistent practice logs.",
          bossSkillId: "skill_active_recall",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Applied Practice",
          subtitle: "Year 3 • Fieldwork & Practice",
          theme: "Turn classroom theory into practical skill",
          milestoneSummary: "Perform well in clinical, lab, or specialized rotations.",
          durationDays: 180,
          bossTitle: "Present Your Work to Peers",
          bossDescription:
            "Give a talk, poster session, or capstone defense and note the feedback you received.",
          bossSkillId: "skill_discourse",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Original Contribution",
          subtitle: "Year 4 • Original Work",
          theme: "Publish, teach, and refine your expertise",
          milestoneSummary: "Contribute meaningful work and support younger students.",
          durationDays: 180,
          bossTitle: "Submit a Major Paper or Capstone",
          bossDescription:
            "Submit a polished paper, thesis chapter, or complete capstone project.",
          bossSkillId: "skill_synthesis",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Five-Year Mastery",
          subtitle: "Year 5 • Capstone Chapter",
          theme: "Deep knowledge paired with health and balance",
          milestoneSummary: "Step into your career with strong fundamentals and grounded habits.",
          durationDays: 180,
          bossTitle: "Complete Your Five-Year Study Milestone",
          bossDescription:
            "Review your 5-year progress from Day 1 habits to skilled practitioner.",
          bossSkillId: "skill_ascetic",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_sch_1",
          title: "50m Memory Recall Study Session",
          description: "Spend 50 minutes testing yourself without notes using flashcards or practice problems.",
          skillId: "skill_active_recall",
          xpReward: 50,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_sch_2",
          title: "30m Summary & Writing Session",
          description: "Spend 30 minutes summarizing one chapter or paper in your own words or editing an assignment.",
          skillId: "skill_synthesis",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_sch_3",
          title: "30m Exercise & Screen-Free Wind-Down",
          description: "Do 30 minutes of movement today and turn off bright screens 30 minutes before sleep.",
          skillId: "skill_endurance",
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Visit Office Hours or Teach One Concept",
        description:
          "Ask a thoughtful question in office hours or explain a tough topic aloud to a classmate.",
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
      archetypeClass: "Creative Maker",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio:
        "You turn ideas and taste into finished creative work. Your path relies on showing up every day to create, sharing pieces openly, and staying energized for long projects.",
      skills: [
        {
          id: "skill_studio_craft",
          name: "Daily Creative Practice",
          icon: "sparkles",
          description: "Daily hands-on creating—writing, designing, composing, or making.",
          primaryAttribute: "craft",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_taste_study",
          name: "Studying Great Work",
          icon: "book",
          description: "Analyzing work you admire, theory, and core fundamentals.",
          primaryAttribute: "intellect",
          secondaryAttribute: "craft",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_publishing",
          name: "Sharing Work Publicly",
          icon: "megaphone",
          description: "Putting finished work out in public and learning from feedback.",
          primaryAttribute: "charisma",
          secondaryAttribute: "willpower",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_body",
          name: "Physical Energy & Mobility",
          icon: "heart",
          description: "Walks, exercise, and posture care that support long creative sessions.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_finish",
          name: "Finishing What You Start",
          icon: "flame",
          description: "Working through the messy middle until a project is actually done.",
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
          title: "Daily Creative Routine",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Show up regularly instead of waiting for inspiration",
          milestoneSummary: "Complete 60+ creative sessions and share 6 finished short pieces.",
          durationDays: 90,
          bossTitle: "Publish Your First Portfolio Collection",
          bossDescription:
            "Share a clean collection of finished pieces publicly with short notes on how you made them.",
          bossSkillId: "skill_studio_craft",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Feedback & Craft",
          subtitle: "Year 1 • Chapter 2 (90 Days)",
          theme: "Improve fundamentals through honest feedback",
          milestoneSummary: "Ask peers or mentors for critique and strengthen your weak spots.",
          durationDays: 90,
          bossTitle: "Finish a Reviewed or Collaborative Piece",
          bossDescription:
            "Complete a project with real deadlines, outside standards, and revisions from feedback.",
          bossSkillId: "skill_publishing",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Signature Series",
          subtitle: "Year 2 • Distinct Voice",
          theme: "Build a recognizable body of work",
          milestoneSummary: "Create a recurring series that connects with an audience or clients.",
          durationDays: 180,
          bossTitle: "Complete a 12-Part Creative Series",
          bossDescription:
            "Plan, create, and release a full themed series from first draft to final polish.",
          bossSkillId: "skill_studio_craft",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Sustainable Creative Work",
          subtitle: "Year 3 • Growth Chapter",
          theme: "Turn your craft into reliable income and trust",
          milestoneSummary: "Build steady creative work, a studio role, or independent audience support.",
          durationDays: 180,
          bossTitle: "Launch a Major Public Release",
          bossDescription:
            "Release a paid, exhibited, or portfolio-defining project with real audience response.",
          bossSkillId: "skill_publishing",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Ambitious Long-Form Work",
          subtitle: "Year 4 • Expansion",
          theme: "Take on a project you could not have done in Year 1",
          milestoneSummary: "Stretch your skills with one larger original project.",
          durationDays: 180,
          bossTitle: "Finish Your Landmark Project Draft",
          bossDescription:
            "Complete a long-form creative project and document your process from start to finish.",
          bossSkillId: "skill_finish",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Five-Year Creative Voice",
          subtitle: "Year 5 • Capstone Chapter",
          theme: "Consistent output and a grounded creative life",
          milestoneSummary: "Work with confidence and help newer creators get started.",
          durationDays: 180,
          bossTitle: "Host Your Five-Year Retrospective Showcase",
          bossDescription:
            "Compare your Year 1 work with your Year 5 portfolio in a public showcase.",
          bossSkillId: "skill_studio_craft",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_art_1",
          title: "45m Focused Creative Session",
          description: "Spend 45 minutes making something real before scrolling anyone else's work.",
          skillId: "skill_studio_craft",
          xpReward: 50,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_art_2",
          title: "25m Practice Fundamentals & Study",
          description: "Spend 25 minutes practicing one core skill or breaking down a piece you admire.",
          skillId: "skill_taste_study",
          xpReward: 40,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_art_3",
          title: "30m Outdoor Walk or Exercise",
          description: "Spend 30 minutes moving outside without screens to clear your head.",
          skillId: "skill_body",
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Share One Finished Piece Publicly",
        description:
          "Publish a finished piece (even if imperfect) and ask one trusted peer for honest feedback.",
        skillId: "skill_publishing",
        xpReward: 115,
      },
    },
  },
];

const DEFAULT_POLYMATH_BUILD: ForgedBuild = {
  archetypeClass: "Balanced Builder",
  archetypeTitle: "Chapter 1 Journey",
  archetypeBio:
    "You are building a well-rounded, steady life one day at a time—growing your main skill, health, learning, and relationships toward your 5-year vision.",
  skills: [
    {
      id: "skill_core_craft",
      name: "Core Skill Practice",
      icon: "hammer",
      description: "Focused practice toward your main 5-year career or personal goal.",
      primaryAttribute: "craft",
      secondaryAttribute: "intellect",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_vitality_forge",
      name: "Strength & Health",
      icon: "heart",
      description: "Consistent workouts, balanced meals, and healthy sleep.",
      primaryAttribute: "vitality",
      secondaryAttribute: "willpower",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_mind_library",
      name: "Deep Reading & Notes",
      icon: "book",
      description: "Reading useful books, taking clear notes, and thinking clearly.",
      primaryAttribute: "intellect",
      secondaryAttribute: "craft",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_social_courage",
      name: "Communication & Relationships",
      icon: "megaphone",
      description: "Starting honest conversations, reaching out, and showing up for people.",
      primaryAttribute: "charisma",
      secondaryAttribute: "willpower",
      decayGraceDays: 4,
      chapterIndex: 1,
    },
    {
      id: "skill_iron_routine",
      name: "Daily Consistency",
      icon: "flame",
      description: "Following through on your plans even on low-energy days.",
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
      title: "Building Daily Rhythm",
      subtitle: "Year 1 • Chapter 1 (90 Days)",
      theme: "Build simple, dependable daily anchors",
      milestoneSummary: "Build steady sleep, exercise, and 1 hour/day of focused skill practice.",
      durationDays: 90,
      bossTitle: "Complete Your 90-Day Milestone Project",
      bossDescription:
        "Finish one concrete milestone toward your 5-year vision and save real proof.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 2,
      yearHorizon: 1,
      title: "Growing Momentum",
      subtitle: "Year 1 • Chapter 2 (90 Days)",
      theme: "Raise your standard & stretch your comfort zone",
      milestoneSummary: "Double your weekly focused hours and hit a measurable fitness goal.",
      durationDays: 90,
      bossTitle: "Hit Your First Fitness & Skill Benchmark",
      bossDescription:
        "Log a personal best in fitness alongside a major project or study milestone.",
      bossSkillId: "skill_vitality_forge",
    },
    {
      index: 3,
      yearHorizon: 2,
      title: "Depth Over Distraction",
      subtitle: "Year 2 • Focus Chapter",
      theme: "Commit to real skill in your main area",
      milestoneSummary: "Build clear competence and spend time around motivated peers.",
      durationDays: 180,
      bossTitle: "Earn Real-World Proof of Skill",
      bossDescription:
        "Land an internship, promotion, client project, or published work recognized by others.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 4,
      yearHorizon: 3,
      title: "Taking Ownership",
      subtitle: "Year 3 • Growth Chapter",
      theme: "Lead projects, stabilize finances, widen your impact",
      milestoneSummary: "Take ownership of larger outcomes and help someone a few steps behind you.",
      durationDays: 180,
      bossTitle: "Lead a Meaningful Project End-to-End",
      bossDescription:
        "Plan and finish an ambitious project from start to finish with clear results.",
      bossSkillId: "skill_social_courage",
    },
    {
      index: 5,
      yearHorizon: 4,
      title: "Compounding Habits",
      subtitle: "Year 4 • Resilience",
      theme: "Turn daily habits into lasting results",
      milestoneSummary: "Enjoy the compounding benefits of health, skill, and trust.",
      durationDays: 180,
      bossTitle: "Complete a Major Personal Challenge",
      bossDescription:
        "Finish a demanding goal (such as a race, major launch, or advanced certification).",
      bossSkillId: "skill_iron_routine",
    },
    {
      index: 6,
      yearHorizon: 5,
      title: "Five-Year Flourishing",
      subtitle: "Year 5 • Capstone Chapter",
      theme: "Living the life you envisioned on Day 1",
      milestoneSummary: "Look back at your Day 1 vision and see how far you have come.",
      durationDays: 180,
      bossTitle: "Complete Your Five-Year Journey Review",
      bossDescription:
        "Complete your 5-year Growth Log review with real proof across all 5 life areas.",
      bossSkillId: "skill_core_craft",
    },
  ],
  dailyTemplates: [
    {
      id: "tpl_poly_1",
      title: "60m Focused Skill Session",
      description: "Spend 60 minutes phone-free practicing the main skill that moves your 5-year vision forward.",
      skillId: "skill_core_craft",
      xpReward: 55,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_2",
      title: "35m Workout or Active Movement",
      description: "Spend 35 minutes on strength training, running, or mobility—keep it simple and consistent.",
      skillId: "skill_vitality_forge",
      xpReward: 40,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_3",
      title: "25m Reading & Short Notes",
      description: "Read non-fiction or study material for 25 minutes and write down 2 key takeaways.",
      skillId: "skill_mind_library",
      xpReward: 35,
      difficulty: "easy",
      chapterIndex: 1,
    },
  ],
  weeklyChallenge: {
    title: "Take One Brave Social Step",
    description:
      "Reach out to someone you admire, attend a meetup or club, or have an honest conversation you have been avoiding.",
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
      title: `${mins}m Uninterrupted Focus Session`,
      description: `Put your phone in another room and spend ${mins} focused minutes practicing ${missedSkillName}. Write down exactly what you completed.`,
      rationale: "Rebuilds momentum right away after a missed day.",
    },
    {
      category: "physical",
      title: `${
        comfortBoundaries.intensity === "spartan" ? "35" : "25"
      }m Unplugged Outdoor Walk or Run + 15m Review`,
      description: `Complete a ${
        comfortBoundaries.intensity === "spartan" ? "35" : "25"
      }-minute brisk walk, run, or bodyweight workout without headphones, then spend 15 minutes reviewing ${missedSkillName}.`,
      rationale: "Uses movement to reset your energy and get back on track.",
    },
    {
      category: "social",
      title: "Send One Progress Check-In Message",
      description: `Message a friend, classmate, or mentor sharing what you are working on in ${missedSkillName}, ask one concrete question, and tell them your next step for the next 48 hours.`,
      rationale: "Brings in real-world support so you don't drift alone.",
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
    return "You took a planned rest day today. Recharge tonight so you can return to your quests fresh tomorrow.";
  }
  if (params.dayStatus === "disciplined") {
    return `All ${params.completedCount} daily quests completed (${params.streak}-day streak). Steady days like this are how your 5-year vision becomes real.`;
  }
  if (params.dayStatus === "partial") {
    return `You made progress today, with ${params.missedCount} quest${params.missedCount === 1 ? "" : "s"} left unfinished. Complete your recovery step tomorrow to get right back in rhythm.`;
  }
  return "Today got away from you—no guilt, just an honest reset. Complete tomorrow's recovery step with proof to restart your momentum.";
}
