import type { ComfortBoundaries } from "@/lib/engine";
import type {
  ForgedBuild,
  Language,
  PsychProfileInput,
  RecalibratedPath,
  RecalibratePathRequest,
  RecentHistoryDay,
  WorkingStyleProfileInput,
} from "./schemas";

type PresetId = "software" | "founder" | "research" | "creative" | "fitness";

interface ArchetypePreset {
  id: PresetId;
  keywords: string[];
  build: ForgedBuild;
}

const PRESETS: ArchetypePreset[] = [
  {
    id: "software",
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
      "lập trình",
      "phần mềm",
      "lập trình viên",
      "kỹ sư",
      "công nghệ",
      "ứng dụng",
      "trí tuệ nhân tạo",
      "máy tính",
      "hệ thống",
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
    id: "founder",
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
      "khởi nghiệp",
      "kinh doanh",
      "doanh nghiệp",
      "công ty",
      "tài chính",
      "đầu tư",
      "bán hàng",
      "tiếp thị",
      "lãnh đạo",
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
    id: "research",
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
      "nghiên cứu",
      "học thuật",
      "bác sĩ",
      "y khoa",
      "luật",
      "tiến sĩ",
      "khoa học",
      "đại học",
      "ôn thi",
      "học bổng",
      "giảng viên",
      "luận văn",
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
    id: "creative",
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
      "sáng tạo",
      "viết lách",
      "thiết kế",
      "nghệ thuật",
      "âm nhạc",
      "làm phim",
      "nội dung",
      "minh họa",
      "nhà văn",
      "tác giả",
      "trò chơi",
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
  {
    id: "fitness",
    keywords: [
      "fitness",
      "athlete",
      "marathon",
      "gym",
      "workout",
      "bodybuilding",
      "health",
      "nutrition",
      "triathlon",
      "thể hình",
      "sức khỏe",
      "tập gym",
      "chạy bộ",
      "thể thao",
      "dinh dưỡng",
      "thể chất",
    ],
    build: {
      archetypeClass: "Athlete & Health Builder",
      archetypeTitle: "Chapter 1 Journey",
      archetypeBio:
        "You are building lasting physical strength, steady energy, and healthy daily routines. Your 5-year path pairs structured training with smart recovery and consistent nutrition.",
      skills: [
        {
          id: "skill_strength_training",
          name: "Strength & Conditioning",
          icon: "heart",
          description: "Progressive strength training, cardio sessions, and proper form.",
          primaryAttribute: "vitality",
          secondaryAttribute: "willpower",
          decayGraceDays: 2,
          chapterIndex: 1,
        },
        {
          id: "skill_nutrition_recovery",
          name: "Nutrition & Sleep Habits",
          icon: "shield",
          description: "Balanced meals, hydration, mobility work, and 7-8 hours of sleep.",
          primaryAttribute: "vitality",
          secondaryAttribute: "intellect",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_training_log",
          name: "Training Plan & Study",
          icon: "book",
          description: "Tracking workouts, learning exercise science, and adjusting loads safely.",
          primaryAttribute: "intellect",
          secondaryAttribute: "craft",
          decayGraceDays: 3,
          chapterIndex: 1,
        },
        {
          id: "skill_training_community",
          name: "Active Community & Coaching",
          icon: "megaphone",
          description: "Training with peers, joining runs or clubs, and sharing progress.",
          primaryAttribute: "charisma",
          secondaryAttribute: "vitality",
          decayGraceDays: 4,
          chapterIndex: 1,
        },
        {
          id: "skill_daily_discipline",
          name: "Steady Daily Discipline",
          icon: "flame",
          description: "Showing up for scheduled sessions even on low-motivation days.",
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
          title: "Consistent Training Base",
          subtitle: "Year 1 • Chapter 1 (90 Days)",
          theme: "Build a repeatable 4x/week training and sleep rhythm",
          milestoneSummary: "Complete 48 logged workouts and maintain a steady sleep schedule.",
          durationDays: 90,
          bossTitle: "Complete Your 90-Day Fitness Baseline Test",
          bossDescription:
            "Record your strength, endurance, and mobility benchmarks after 90 days of steady training.",
          bossSkillId: "skill_strength_training",
        },
        {
          index: 2,
          yearHorizon: 1,
          title: "Fuel & Recovery Mastery",
          subtitle: "Year 1 • Chapter 2 (90 Days)",
          theme: "Dial in nutrition, mobility, and injury prevention",
          milestoneSummary: "Prep balanced meals consistently and hit your first endurance or strength goal.",
          durationDays: 90,
          bossTitle: "Hit Your First Strength or 10K Milestone",
          bossDescription:
            "Complete a timed 10K run or hit your target compound lift numbers with clean form.",
          bossSkillId: "skill_nutrition_recovery",
        },
        {
          index: 3,
          yearHorizon: 2,
          title: "Structured Athletic Growth",
          subtitle: "Year 2 • Growth Chapter",
          theme: "Follow periodized training blocks with measurable gains",
          milestoneSummary: "Train through structured cycles and enter a local event or challenge.",
          durationDays: 180,
          bossTitle: "Finish an Official Race or Athletic Event",
          bossDescription:
            "Prepare for and complete a half-marathon, lifting meet, or local athletic event.",
          bossSkillId: "skill_strength_training",
        },
        {
          index: 4,
          yearHorizon: 3,
          title: "Resilient Body & Mind",
          subtitle: "Year 3 • Specialization",
          theme: "Pair high performance with long-term joint health",
          milestoneSummary: "Maintain peak fitness alongside work or study without burnout.",
          durationDays: 180,
          bossTitle: "Lead a Community Workout or Run Group",
          bossDescription:
            "Organize or guide a weekly training session with friends or a local club.",
          bossSkillId: "skill_training_community",
        },
        {
          index: 5,
          yearHorizon: 4,
          title: "Endurance & Mastery",
          subtitle: "Year 4 • Expansion",
          theme: "Take on an ambitious physical challenge with confidence",
          milestoneSummary: "Prepare methodically for a landmark personal fitness goal.",
          durationDays: 180,
          bossTitle: "Complete Your Landmark Athletic Goal",
          bossDescription:
            "Finish a marathon, triathlon, or multi-month body-composition and strength goal.",
          bossSkillId: "skill_daily_discipline",
        },
        {
          index: 6,
          yearHorizon: 5,
          title: "Five-Year Vitality",
          subtitle: "Year 5 • Capstone Chapter",
          theme: "Lifelong strength, energy, and healthy habits",
          milestoneSummary: "Live with dependable energy, strong habits, and balanced health.",
          durationDays: 180,
          bossTitle: "Complete Your Five-Year Health Review",
          bossDescription:
            "Compare your Day 1 baseline with your Year 5 health, strength, and habit logs.",
          bossSkillId: "skill_strength_training",
        },
      ],
      dailyTemplates: [
        {
          id: "tpl_fit_1",
          title: "45m Structured Strength or Cardio Session",
          description: "Complete your planned 45-minute workout with warm-up and log every set or distance.",
          skillId: "skill_strength_training",
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: 1,
        },
        {
          id: "tpl_fit_2",
          title: "20m Meal Prep & Mobility Stretch",
          description: "Prepare a balanced high-protein meal and spend 10 minutes on post-work mobility.",
          skillId: "skill_nutrition_recovery",
          xpReward: 40,
          difficulty: "easy",
          chapterIndex: 1,
        },
        {
          id: "tpl_fit_3",
          title: "15m Workout Log & Recovery Check",
          description: "Log today's training numbers, water intake, and set your sleep cutoff for tonight.",
          skillId: "skill_training_log",
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: 1,
        },
      ],
      weeklyChallenge: {
        title: "Join One Group Run or Active Session",
        description:
          "Train with a friend, join a local running/gym group, or share your weekly training recap.",
        skillId: "skill_training_community",
        xpReward: 110,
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

const VI_PRESET_BUILDS: Record<PresetId, ForgedBuild> = {
  software: {
    archetypeClass: "Người Xây Dựng Phần Mềm",
    archetypeTitle: "Hành Trình Chương 1",
    archetypeBio:
      "Bạn biến ý tưởng thành phần mềm chạy thật và hệ thống đáng tin cậy. Lộ trình 5 năm của bạn cân bằng giữa việc lập trình đều đặn, giữ thể lực bền bỉ cho những phiên làm việc sâu và chia sẻ rõ ràng điều mình làm ra.",
    skills: [
      {
        id: "skill_systems_craft",
        name: "Kỹ Năng Lập Trình & Hệ Thống",
        icon: "code",
        description: "Viết code tập trung, thiết kế kiến trúc gọn gàng và hoàn thiện sản phẩm chạy thật.",
        primaryAttribute: "craft",
        secondaryAttribute: "intellect",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_deep_study",
        name: "Tư Duy Thuật Toán & CS",
        icon: "book",
        description: "Nắm vững nền tảng khoa học máy tính, đọc tài liệu kỹ thuật và giải quyết bài toán khó.",
        primaryAttribute: "intellect",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_iron_stamina",
        name: "Thể Lực Bền Bỉ",
        icon: "heart",
        description: "Tập sức mạnh, chạy bộ và ngủ đủ giấc để giữ sự tỉnh táo ổn định mỗi ngày.",
        primaryAttribute: "vitality",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_guild_voice",
        name: "Viết Chia Sẻ & Demo Sản Phẩm",
        icon: "megaphone",
        description: "Giải thích công việc kỹ thuật dễ hiểu, kết nối đồng nghiệp và giới thiệu sản phẩm.",
        primaryAttribute: "charisma",
        secondaryAttribute: "craft",
        decayGraceDays: 4,
        chapterIndex: 1,
      },
      {
        id: "skill_monk_focus",
        name: "Tập Trung Sâu",
        icon: "flame",
        description: "Làm việc không điện thoại và cắt bỏ các yếu tố gây xao nhãng hằng ngày.",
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
        title: "Xây Nền Tảng Lập Trình Đều Đặn",
        subtitle: "Năm 1 • Chương 1 (90 Ngày)",
        theme: "Ra sản phẩm đều đặn và giữ nhịp tập trung mỗi ngày",
        milestoneSummary: "Hoàn thành 1 ứng dụng full-stack chạy thật và duy trì tập thể lực 4 buổi/tuần.",
        durationDays: 90,
        bossTitle: "Ra Mắt Dự Án Chạy Thật Đầu Tiên",
        bossDescription:
          "Triển khai một sản phẩm có người dùng thật, kèm tài liệu hướng dẫn rõ ràng hoặc video demo ngắn.",
        bossSkillId: "skill_systems_craft",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Đào Sâu Nền Tảng Kỹ Thuật",
        subtitle: "Năm 1 • Chương 2 (90 Ngày)",
        theme: "Hiểu sâu bản chất kỹ thuật và có minh chứng công khai",
        milestoneSummary: "Nắm chắc nền tảng CS, viết 6 bài ghi chú kỹ thuật và vượt qua phỏng vấn thử.",
        durationDays: 90,
        bossTitle: "Hoàn Thành 5 Buổi Phỏng Vấn Thử Hoặc PR Mã Nguồn Mở",
        bossDescription:
          "Hoàn thành 5 buổi phỏng vấn kỹ thuật bấm giờ hoặc 5 pull request mã nguồn mở kèm bài học rút ra.",
        bossSkillId: "skill_deep_study",
      },
      {
        index: 3,
        yearHorizon: 2,
        title: "Làm Việc Trong Môi Trường Thực Tế",
        subtitle: "Năm 2 • Chương Tăng Trưởng",
        theme: "Tạo giá trị thực tế với kỷ luật kỹ thuật cao",
        milestoneSummary: "Phụ trách tính năng chạy production tại nơi thực tập, phòng lab hoặc sản phẩm cá nhân.",
        durationDays: 180,
        bossTitle: "Phụ Trách Trọn Vẹn Một Hệ Thống Chạy Thật",
        bossDescription:
          "Thiết kế, triển khai và theo dõi một hệ thống phục vụ người dùng thật với chỉ số ổn định rõ ràng.",
        bossSkillId: "skill_systems_craft",
      },
      {
        index: 4,
        yearHorizon: 3,
        title: "Hệ Thống & Dẫn Dắt",
        subtitle: "Năm 3 • Chuyên Sâu",
        theme: "Chuyên môn vững vàng và hỗ trợ người đi sau",
        milestoneSummary: "Trở thành người xây dựng đáng tin cậy trong lĩnh vực chọn lọc và vẫn giữ sức khỏe tốt.",
        durationDays: 180,
        bossTitle: "Dẫn Dắt Một Đợt Ra Mắt Kỹ Thuật Lớn",
        bossDescription:
          "Điều phối một cột mốc kỹ thuật quan trọng từ bản thiết kế đến khi ra mắt và hướng dẫn người mới.",
        bossSkillId: "skill_guild_voice",
      },
      {
        index: 5,
        yearHorizon: 4,
        title: "Tự Chủ Trong Nghề",
        subtitle: "Năm 4 • Tự Chủ",
        theme: "Tài chính vững và sản phẩm mang dấu ấn riêng",
        milestoneSummary: "Xây kỷ luật tài chính tốt cùng bộ sản phẩm có giá trị lâu dài.",
        durationDays: 180,
        bossTitle: "Ra Mắt Một Công Cụ Hoặc Sản Phẩm Bền Vững",
        bossDescription:
          "Đưa ra thị trường một sản phẩm, công cụ tạo doanh thu hoặc công trình nghiên cứu hữu ích lâu dài.",
        bossSkillId: "skill_systems_craft",
      },
      {
        index: 6,
        yearHorizon: 5,
        title: "Vững Vàng Sau 5 Năm",
        subtitle: "Năm 5 • Chương Tổng Kết",
        theme: "Sống đúng tầm nhìn 5 năm với tay nghề vững chắc",
        milestoneSummary: "Kết hợp chuyên môn kỹ thuật sâu, sức khỏe dẻo dai và sự hào phóng trong dẫn dắt.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Cột Mốc 5 Năm Người Xây Dựng",
        bossDescription:
          "Tổng kết hành trình 5 năm với minh chứng thực tế về tay nghề, sức khỏe và sự trưởng thành.",
        bossSkillId: "skill_monk_focus",
      },
    ],
    dailyTemplates: [
      {
        id: "tpl_eng_1",
        title: "60p Tập trung lập trình không điện thoại",
        description: "Viết code hoặc xây trực tiếp dự án đang làm trong 60 phút mà không mở tab gây xao nhãng.",
        skillId: "skill_systems_craft",
        xpReward: 55,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_eng_2",
        title: "30p Học kỹ thuật & giải bài tập",
        description: "Dành 30 phút học thuật toán, kiến thức nền tảng hoặc đọc tài liệu và tóm tắt lại điều vừa hiểu.",
        skillId: "skill_deep_study",
        xpReward: 40,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_eng_3",
        title: "35p Tập thể lực hoặc chạy bộ",
        description: "Dành 35 phút tập sức mạnh, chạy bộ hoặc vận động để giữ năng lượng ổn định và đầu óc tỉnh táo.",
        skillId: "skill_iron_stamina",
        xpReward: 40,
        difficulty: "easy",
        chapterIndex: 1,
      },
    ],
    weeklyChallenge: {
      title: "Viết 1 Ghi Chú Tiến Độ Cuối Tuần",
      description:
        "Tóm tắt ngắn điều bạn đã làm ra, lỗi đã sửa và bài học trong tuần rồi chia sẻ với bạn bè hoặc đăng công khai.",
      skillId: "skill_guild_voice",
      xpReward: 110,
    },
  },
  founder: {
    archetypeClass: "Nhà Sáng Lập Độc Lập",
    archetypeTitle: "Hành Trình Chương 1",
    archetypeBio:
      "Bạn đang xây dựng một cuộc sống tự chủ, dám chịu trách nhiệm và tạo giá trị thật cho khách hàng. Con đường của bạn kết hợp giữa làm sản phẩm thực tế, giao tiếp rõ ràng và hành động bền bỉ mỗi ngày.",
    skills: [
      {
        id: "skill_venture_craft",
        name: "Làm Sản Phẩm & Gói Dịch Vụ",
        icon: "compass",
        description: "Đưa ra giải pháp cụ thể, kiểm chứng nhu cầu khách hàng và cải tiến nhanh.",
        primaryAttribute: "craft",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_persuasion",
        name: "Giao Tiếp & Kết Nối Khách Hàng",
        icon: "megaphone",
        description: "Chủ động liên hệ lịch sự, trình bày rõ giá trị, lắng nghe kỹ và xây dựng niềm tin.",
        primaryAttribute: "charisma",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_strategy",
        name: "Tài Chính & Chiến Lược Thực Tế",
        icon: "book",
        description: "Hiểu thị trường, tính toán chi phí - lợi nhuận, quản lý ngân sách cá nhân và ra quyết định tỉnh táo.",
        primaryAttribute: "intellect",
        secondaryAttribute: "craft",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_vitality",
        name: "Năng Lượng & Thể Lực",
        icon: "heart",
        description: "Quản lý năng lượng hằng ngày, tập luyện đều đặn và giữ giấc ngủ ổn định.",
        primaryAttribute: "vitality",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_grit",
        name: "Bền Bỉ Theo Đến Cùng",
        icon: "shield",
        description: "Bình tĩnh trước lời từ chối và hoàn thành trọn vẹn việc đã cam kết.",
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
        title: "Minh Chứng Giá Trị Đầu Tiên",
        subtitle: "Năm 1 • Chương 1 (90 Ngày)",
        theme: "Nói chuyện với người dùng thật và tạo giá trị đầu tiên",
        milestoneSummary: "Trò chuyện với 30 khách hàng tiềm năng và hoàn thiện gói dịch vụ hoặc sản phẩm thử.",
        durationDays: 90,
        bossTitle: "Hoàn Thành Gói Dịch Vụ Hoặc Sản Phẩm Kiểm Chứng Đầu Tiên",
        bossDescription:
          "Bàn giao một dịch vụ có trả phí, bản MVP đã kiểm chứng hoặc kết quả đo được cho khách hàng thật.",
        bossSkillId: "skill_venture_craft",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Kết Nối Đều Đặn & Kỷ Luật Tiền Bạc",
        subtitle: "Năm 1 • Chương 2 (90 Ngày)",
        theme: "Xây thói quen kết nối đều đặn và kiểm soát dòng tiền",
        milestoneSummary: "Duy trì nhịp liên hệ hoặc chia sẻ nội dung hằng tuần và ghi chép thu chi rõ ràng.",
        durationDays: 90,
        bossTitle: "Hoàn Thành 100 Cuộc Trò Chuyện Khách Hàng",
        bossDescription:
          "Ghi lại 100 cuộc trao đổi tìm hiểu nhu cầu và đúc kết 5 bài học thị trường quan trọng nhất.",
        bossSkillId: "skill_persuasion",
      },
      {
        index: 3,
        yearHorizon: 2,
        title: "Xây Quy Trình Lặp Lại Được",
        subtitle: "Năm 2 • Chương Tăng Trưởng",
        theme: "Biến nỗ lực cá nhân thành hệ thống vận hành đều đặn",
        milestoneSummary: "Tạo doanh thu hằng tháng ổn định hoặc tích lũy kinh nghiệm vận hành vững chắc.",
        durationDays: 180,
        bossTitle: "Vận Hành Quy Trình Bán Hàng & Bàn Giao 3 Tháng Liên Tiếp",
        bossDescription:
          "Viết quy trình tìm khách và bàn giao dịch vụ rồi vận hành ổn định trong 3 tháng liên tục.",
        bossSkillId: "skill_strategy",
      },
      {
        index: 4,
        yearHorizon: 3,
        title: "Đội Nhóm & Hợp Tác",
        subtitle: "Năm 3 • Mở Rộng & Cộng Sự",
        theme: "Làm việc cùng cộng sự tin cậy để nhân rộng kết quả",
        milestoneSummary: "Dẫn dắt một nhóm nhỏ hoặc đối tác bền chặt mà vẫn giữ thời gian làm việc sâu.",
        durationDays: 180,
        bossTitle: "Dẫn Dắt Một Đợt Ra Mắt Cùng Đội Nhóm",
        bossDescription:
          "Hoàn thành một dự án lớn cùng cộng sự với mục tiêu rõ ràng và buổi đánh giá thẳng thắn sau dự án.",
        bossSkillId: "skill_persuasion",
      },
      {
        index: 5,
        yearHorizon: 4,
        title: "Tài Chính Bền Vững",
        subtitle: "Năm 4 • Tích Lũy Tài Sản",
        theme: "Xây nền tảng tài chính dài hạn và sự chủ động",
        milestoneSummary: "Tạo quỹ dự phòng vững chắc, uy tín nghề nghiệp và sự linh hoạt chiến lược.",
        durationDays: 180,
        bossTitle: "Hoàn Thiện Quỹ Dự Phòng & Kế Hoạch Tài Chính 12 Tháng",
        bossDescription:
          "Kiểm chứng kỷ luật tài chính bằng bảng cân đối rõ ràng và kế hoạch tích lũy dài hạn.",
        bossSkillId: "skill_strategy",
      },
      {
        index: 6,
        yearHorizon: 5,
        title: "Tự Chủ Sau 5 Năm",
        subtitle: "Năm 5 • Chương Tổng Kết",
        theme: "Kinh doanh có ý nghĩa cùng sức khỏe cân bằng",
        milestoneSummary: "Vận hành công việc phát triển bền vững mà không đánh đổi sức khỏe hay nguyên tắc.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Cột Mốc 5 Năm Nhà Sáng Lập",
        bossDescription:
          "Nhìn lại hành trình 5 năm trên cả 3 mặt: hiệu quả kinh doanh, sức khỏe và năng lực lãnh đạo.",
        bossSkillId: "skill_grit",
      },
    ],
    dailyTemplates: [
      {
        id: "tpl_fnd_1",
        title: "60p Làm việc trọng tâm cho sản phẩm/dịch vụ",
        description: "Dành 60 phút cải thiện sản phẩm, hoàn thiện gói dịch vụ hoặc xử lý đầu việc quan trọng nhất trước khi lướt mạng.",
        skillId: "skill_venture_craft",
        xpReward: 55,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_fnd_2",
        title: "Gửi 3 tin nhắn kết nối có tâm",
        description: "Nhắn cho 3 khách hàng, mentor hoặc bạn cùng ngành với sự quan tâm thật và lý do kết nối rõ ràng.",
        skillId: "skill_persuasion",
        xpReward: 45,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_fnd_3",
        title: "35p Tập sức mạnh & cardio",
        description: "Dành 35 phút rèn luyện cơ thể để giữ nguồn năng lượng bền bỉ suốt cả tuần.",
        skillId: "skill_vitality",
        xpReward: 40,
        difficulty: "easy",
        chapterIndex: 1,
      },
    ],
    weeklyChallenge: {
      title: "Tổng Kết Tài Chính & Chiến Lược Tuần",
      description:
        "Xem lại chi tiêu, các thử nghiệm đã làm và 3 bài học lớn nhất từ các cuộc trao đổi trong tuần.",
      skillId: "skill_strategy",
      xpReward: 110,
    },
  },
  research: {
    archetypeClass: "Người Học Thuật & Nghiên Cứu",
    archetypeTitle: "Hành Trình Chương 1",
    archetypeBio:
      "Bạn hướng tới sự hiểu biết sâu sắc thay vì học lướt bề mặt. Lộ trình của bạn kết hợp ôn tập chủ động hằng ngày, viết mạch lạc và giữ giấc ngủ đều đặn qua những học kỳ căng thẳng.",
    skills: [
      {
        id: "skill_active_recall",
        name: "Học Sâu & Tự Kiểm Tra",
        icon: "book",
        description: "Tự truy hồi kiến thức không nhìn vở, ôn tập ngắt quãng và giải bài tập khó.",
        primaryAttribute: "intellect",
        secondaryAttribute: "willpower",
        decayGraceDays: 2,
        chapterIndex: 1,
      },
      {
        id: "skill_synthesis",
        name: "Nghiên Cứu & Viết Học Thuật",
        icon: "scroll",
        description: "Tóm tắt bài báo khoa học, lập luận rõ ràng và phân tích cẩn trọng.",
        primaryAttribute: "craft",
        secondaryAttribute: "intellect",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_endurance",
        name: "Giấc Ngủ & Sức Bền Trí Óc",
        icon: "heart",
        description: "Ngủ đúng giờ, vận động đều đặn và hồi phục căng thẳng để tránh kiệt sức.",
        primaryAttribute: "vitality",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_discourse",
        name: "Thuyết Trình & Trao Đổi Chuyên Môn",
        icon: "megaphone",
        description: "Chủ động đặt câu hỏi trên lớp, gặp giảng viên giờ tiếp sinh viên và trình bày ý tưởng rõ ràng.",
        primaryAttribute: "charisma",
        secondaryAttribute: "intellect",
        decayGraceDays: 4,
        chapterIndex: 1,
      },
      {
        id: "skill_ascetic",
        name: "Kỷ Luật Học Tập Hằng Ngày",
        icon: "flame",
        description: "Giữ nhịp học đều đặn mỗi ngày ngay cả khi động lực xuống thấp.",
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
        title: "Học Đều Không Nước Đến Chân Mới Nhảy",
        subtitle: "Năm 1 • Chương 1 (90 Ngày)",
        theme: "Thay thói quen học dồn bằng tự ôn tập mỗi ngày",
        milestoneSummary: "Hoàn thành trọn học kỳ không thức trắng học tủ nhờ ôn tập hằng ngày và ghi chú gọn.",
        durationDays: 90,
        bossTitle: "Hoàn Thành Học Kỳ Không Học Dồn",
        bossDescription:
          "Vượt qua các bài thi hoặc tiểu luận lớn với ghi chú ôn tập hằng tuần và bản tự rút kinh nghiệm ngắn.",
        bossSkillId: "skill_active_recall",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Bắt Tay Vào Nghiên Cứu Thực Tế",
        subtitle: "Năm 1 • Chương 2 (90 Ngày)",
        theme: "Chuyển từ chỉ đọc sang đóng góp thực tế",
        milestoneSummary: "Tham gia nhóm nghiên cứu, kiến tập chuyên môn hoặc viết một bài tổng quan độc lập.",
        durationDays: 90,
        bossTitle: "Hoàn Thành Bản Tổng Quan Nghiên Cứu Có Mentor Góp Ý",
        bossDescription:
          "Viết một bản tóm lược tài liệu hoặc thí nghiệm nhỏ được giảng viên hay mentor nhận xét.",
        bossSkillId: "skill_synthesis",
      },
      {
        index: 3,
        yearHorizon: 2,
        title: "Sẵn Sàng Cho Kỳ Thi Lớn",
        subtitle: "Năm 2 • Chương Tăng Trưởng",
        theme: "Chuẩn bị bài bản, bình tĩnh cho các kỳ thi quan trọng",
        milestoneSummary: "Ôn luyện từng bước cho kỳ thi đầu vào, chứng chỉ chuyên môn hoặc hồ sơ học bổng.",
        durationDays: 180,
        bossTitle: "Đạt Cột Mốc Điểm Số Hoặc Học Bổng Mục Tiêu",
        bossDescription:
          "Đạt mức điểm hoặc kết quả tuyển chọn mục tiêu dựa trên nhiều tháng luyện đề đều đặn.",
        bossSkillId: "skill_active_recall",
      },
      {
        index: 4,
        yearHorizon: 3,
        title: "Thực Hành Chuyên Môn",
        subtitle: "Năm 3 • Thực Tập & Ứng Dụng",
        theme: "Biến lý thuyết trên lớp thành kỹ năng thực hành",
        milestoneSummary: "Làm tốt trong các đợt thực tập lâm sàng, phòng thí nghiệm hoặc dự án chuyên ngành.",
        durationDays: 180,
        bossTitle: "Trình Bày Công Trình Trước Đồng Môn",
        bossDescription:
          "Thực hiện một buổi báo cáo, poster hoặc bảo vệ đồ án và ghi nhận đầy đủ góp ý chuyên môn.",
        bossSkillId: "skill_discourse",
      },
      {
        index: 5,
        yearHorizon: 4,
        title: "Đóng Góp Độc Lập",
        subtitle: "Năm 4 • Công Trình Riêng",
        theme: "Công bố, chia sẻ kiến thức và đào sâu chuyên môn",
        milestoneSummary: "Tạo ra sản phẩm nghiên cứu chất lượng và hỗ trợ sinh viên khóa dưới.",
        durationDays: 180,
        bossTitle: "Nộp Bài Báo Hoặc Khóa Luận Hoàn Chỉnh",
        bossDescription:
          "Hoàn thiện và nộp một bài nghiên cứu, chương luận văn hoặc đồ án tốt nghiệp chỉn chu.",
        bossSkillId: "skill_synthesis",
      },
      {
        index: 6,
        yearHorizon: 5,
        title: "Vững Chuyên Môn Sau 5 Năm",
        subtitle: "Năm 5 • Chương Tổng Kết",
        theme: "Tri thức sâu sắc song hành cùng sức khỏe cân bằng",
        milestoneSummary: "Bước vào sự nghiệp chuyên môn với nền tảng vững và thói quen sống lành mạnh.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Cột Mốc 5 Năm Học Thuật",
        bossDescription:
          "Tổng kết chặng đường 5 năm từ những thói quen Ngày 1 đến năng lực hành nghề vững vàng.",
        bossSkillId: "skill_ascetic",
      },
    ],
    dailyTemplates: [
      {
        id: "tpl_sch_1",
        title: "50p Ôn tập chủ động không mở vở",
        description: "Dành 50 phút tự kiểm tra kiến thức bằng flashcard hoặc tự giải bài tập mà không xem đáp án trước.",
        skillId: "skill_active_recall",
        xpReward: 50,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_sch_2",
        title: "30p Tóm tắt tài liệu & luyện viết",
        description: "Dành 30 phút tóm tắt một chương sách hay bài báo bằng lời của bạn hoặc chỉnh sửa bài viết.",
        skillId: "skill_synthesis",
        xpReward: 40,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_sch_3",
        title: "30p Vận động & rời màn hình trước khi ngủ",
        description: "Vận động 30 phút trong ngày và tắt màn hình sáng 30 phút trước giờ đi ngủ.",
        skillId: "skill_endurance",
        xpReward: 35,
        difficulty: "easy",
        chapterIndex: 1,
      },
    ],
    weeklyChallenge: {
      title: "Hỏi Giảng Viên Hoặc Giảng Lại 1 Khái Niệm Khó",
      description:
        "Đặt một câu hỏi sâu với giảng viên/mentor hoặc tự giải thích thành tiếng một chủ đề khó cho bạn học.",
      skillId: "skill_discourse",
      xpReward: 105,
    },
  },
  creative: {
    archetypeClass: "Người Sáng Tạo Nội Dung",
    archetypeTitle: "Hành Trình Chương 1",
    archetypeBio:
      "Bạn biến ý tưởng và gu thẩm mỹ thành sản phẩm sáng tạo hoàn chỉnh. Con đường của bạn dựa trên việc ngồi vào bàn làm đều mỗi ngày, mạnh dạn chia sẻ tác phẩm và giữ năng lượng tốt cho dự án dài hơi.",
    skills: [
      {
        id: "skill_studio_craft",
        name: "Thực Hành Sáng Tạo Hằng Ngày",
        icon: "sparkles",
        description: "Tự tay tạo ra sản phẩm mỗi ngày—viết, thiết kế, sáng tác hoặc dựng hình.",
        primaryAttribute: "craft",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_taste_study",
        name: "Phân Tích Tác Phẩm Hay",
        icon: "book",
        description: "Mổ xẻ những tác phẩm bạn ngưỡng mộ, học lý thuyết và rèn nền tảng.",
        primaryAttribute: "intellect",
        secondaryAttribute: "craft",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_publishing",
        name: "Chia Sẻ Tác Phẩm Công Khai",
        icon: "megaphone",
        description: "Đăng tải sản phẩm hoàn thiện ra công chúng và học từ phản hồi thật.",
        primaryAttribute: "charisma",
        secondaryAttribute: "willpower",
        decayGraceDays: 4,
        chapterIndex: 1,
      },
      {
        id: "skill_body",
        name: "Thể Lực & Giãn Cơ",
        icon: "heart",
        description: "Đi bộ, tập thể dục và chăm sóc tư thế để ngồi sáng tạo bền bỉ lâu dài.",
        primaryAttribute: "vitality",
        secondaryAttribute: "willpower",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_finish",
        name: "Hoàn Thiện Đến Phút Cuối",
        icon: "flame",
        description: "Vượt qua đoạn giữa rắc rối để đưa dự án về đích thực sự.",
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
        title: "Nhịp Sáng Tạo Hằng Ngày",
        subtitle: "Năm 1 • Chương 1 (90 Ngày)",
        theme: "Ngồi vào bàn làm đều đặn thay vì chờ cảm hứng",
        milestoneSummary: "Hoàn thành hơn 60 buổi thực hành và chia sẻ 6 tác phẩm ngắn hoàn chỉnh.",
        durationDays: 90,
        bossTitle: "Công Bố Bộ Portfolio Đầu Tiên",
        bossDescription:
          "Tổng hợp một bộ tác phẩm hoàn thiện gọn gàng, đăng công khai kèm ghi chú ngắn về cách bạn làm.",
        bossSkillId: "skill_studio_craft",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Lắng Nghe Góp Ý & Nâng Tay Nghề",
        subtitle: "Năm 1 • Chương 2 (90 Ngày)",
        theme: "Nâng nền tảng chuyên môn qua phản hồi thẳng thắn",
        milestoneSummary: "Chủ động xin nhận xét từ đồng nghiệp hoặc mentor và khắc phục điểm yếu rõ nhất.",
        durationDays: 90,
        bossTitle: "Hoàn Thành Một Tác Phẩm Có Góp Ý Hoặc Hợp Tác",
        bossDescription:
          "Hoàn thiện một dự án có hạn chót rõ ràng, tiêu chuẩn bên ngoài và chỉnh sửa từ phản hồi thực tế.",
        bossSkillId: "skill_publishing",
      },
      {
        index: 3,
        yearHorizon: 2,
        title: "Chuỗi Tác Phẩm Mang Dấu Ấn Riêng",
        subtitle: "Năm 2 • Định Hình Phong Cách",
        theme: "Xây dựng bộ sản phẩm có phong cách dễ nhận diện",
        milestoneSummary: "Tạo một chuỗi nội dung định kỳ kết nối được với khán giả hoặc khách hàng.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Chuỗi 12 Tác Phẩm Cùng Chủ Đề",
        bossDescription:
          "Lên kế hoạch, thực hiện và phát hành trọn bộ chuỗi tác phẩm từ bản nháp đầu đến bản hoàn thiện.",
        bossSkillId: "skill_studio_craft",
      },
      {
        index: 4,
        yearHorizon: 3,
        title: "Sáng Tạo Bền Vững",
        subtitle: "Năm 3 • Chương Tăng Trưởng",
        theme: "Biến kỹ năng sáng tạo thành thu nhập và uy tín ổn định",
        milestoneSummary: "Xây nguồn công việc sáng tạo đều đặn, vị trí tại studio hoặc cộng đồng ủng hộ độc lập.",
        durationDays: 180,
        bossTitle: "Ra Mắt Một Dự Án Công Khai Lớn",
        bossDescription:
          "Phát hành một sản phẩm có doanh thu, triển lãm hoặc cột mốc portfolio tạo phản hồi rõ rệt.",
        bossSkillId: "skill_publishing",
      },
      {
        index: 5,
        yearHorizon: 4,
        title: "Dự Án Dài Hơi Đầy Tham Vọng",
        subtitle: "Năm 4 • Mở Rộng",
        theme: "Thử sức với dự án lớn mà Năm 1 bạn chưa thể làm",
        milestoneSummary: "Nâng trần năng lực bằng một dự án nguyên bản có quy mô lớn hơn.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Bản Thảo Dự Án Dấu Ấn",
        bossDescription:
          "Hoàn thành một dự án sáng tạo dài hơi và ghi lại toàn bộ quá trình từ lúc bắt đầu đến khi xong.",
        bossSkillId: "skill_finish",
      },
      {
        index: 6,
        yearHorizon: 5,
        title: "Tiếng Nói Sáng Tạo Sau 5 Năm",
        subtitle: "Năm 5 • Chương Tổng Kết",
        theme: "Đều đặn ra tác phẩm với cuộc sống cân bằng",
        milestoneSummary: "Làm nghề tự tin và chia sẻ kinh nghiệm giúp người mới bắt đầu.",
        durationDays: 180,
        bossTitle: "Tổ Chức Buổi Nhìn Lại Portfolio 5 Năm",
        bossDescription:
          "So sánh tác phẩm Năm 1 với bộ portfolio Năm 5 trong một bài giới thiệu hoặc buổi chia sẻ công khai.",
        bossSkillId: "skill_studio_craft",
      },
    ],
    dailyTemplates: [
      {
        id: "tpl_art_1",
        title: "45p Thực hành sáng tạo tập trung",
        description: "Dành 45 phút tự tay làm ra sản phẩm thật trước khi xem tác phẩm của người khác.",
        skillId: "skill_studio_craft",
        xpReward: 50,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_art_2",
        title: "25p Luyện nền tảng & phân tích tác phẩm",
        description: "Dành 25 phút luyện một kỹ thuật cốt lõi hoặc phân tích cách làm của một tác phẩm bạn thích.",
        skillId: "skill_taste_study",
        xpReward: 40,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_art_3",
        title: "30p Đi bộ ngoài trời hoặc tập thể dục",
        description: "Dành 30 phút vận động ngoài trời không dùng điện thoại để đầu óc thông thoáng.",
        skillId: "skill_body",
        xpReward: 35,
        difficulty: "easy",
        chapterIndex: 1,
      },
    ],
    weeklyChallenge: {
      title: "Chia Sẻ Công Khai 1 Tác Phẩm Hoàn Chỉnh",
      description:
        "Đăng một sản phẩm bạn đã hoàn thành (dù chưa hoàn hảo) và nhờ một người tin cậy góp ý thật lòng.",
      skillId: "skill_publishing",
      xpReward: 115,
    },
  },
  fitness: {
    archetypeClass: "Người Rèn Luyện Thể Chất",
    archetypeTitle: "Hành Trình Chương 1",
    archetypeBio:
      "Bạn đang xây dựng nền tảng sức mạnh bền bỉ, năng lượng ổn định và thói quen sống khỏe mỗi ngày. Lộ trình 5 năm của bạn kết hợp tập luyện có kế hoạch, hồi phục thông minh và dinh dưỡng đều đặn.",
    skills: [
      {
        id: "skill_strength_training",
        name: "Sức Mạnh & Thể Lực",
        icon: "heart",
        description: "Tập sức mạnh tăng tiến, chạy bộ/cardio và giữ đúng kỹ thuật động tác.",
        primaryAttribute: "vitality",
        secondaryAttribute: "willpower",
        decayGraceDays: 2,
        chapterIndex: 1,
      },
      {
        id: "skill_nutrition_recovery",
        name: "Dinh Dưỡng & Giấc Ngủ",
        icon: "shield",
        description: "Ăn uống cân bằng, uống đủ nước, giãn cơ và ngủ đủ 7-8 tiếng mỗi đêm.",
        primaryAttribute: "vitality",
        secondaryAttribute: "intellect",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_training_log",
        name: "Theo Dõi Lịch Tập & Kiến Thức",
        icon: "book",
        description: "Ghi chép buổi tập, học kiến thức thể thao và điều chỉnh cường độ an toàn.",
        primaryAttribute: "intellect",
        secondaryAttribute: "craft",
        decayGraceDays: 3,
        chapterIndex: 1,
      },
      {
        id: "skill_training_community",
        name: "Cộng Đồng Tập Luyện",
        icon: "megaphone",
        description: "Tập cùng bạn bè, tham gia câu lạc bộ chạy/gym và chia sẻ tiến bộ.",
        primaryAttribute: "charisma",
        secondaryAttribute: "vitality",
        decayGraceDays: 4,
        chapterIndex: 1,
      },
      {
        id: "skill_daily_discipline",
        name: "Kỷ Luật Đều Đặn",
        icon: "flame",
        description: "Có mặt đúng lịch tập ngay cả vào những ngày ít hứng thú nhất.",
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
        title: "Xây Nền Tảng Tập Luyện Đều Đặn",
        subtitle: "Năm 1 • Chương 1 (90 Ngày)",
        theme: "Tạo nhịp tập 4 buổi/tuần và ngủ đúng giờ",
        milestoneSummary: "Hoàn thành 48 buổi tập có ghi chép và giữ lịch ngủ ổn định.",
        durationDays: 90,
        bossTitle: "Hoàn Thành Bài Kiểm Tra Thể Lực 90 Ngày",
        bossDescription:
          "Ghi lại chỉ số sức mạnh, sức bền và độ linh hoạt của bạn sau 90 ngày tập luyện đều đặn.",
        bossSkillId: "skill_strength_training",
      },
      {
        index: 2,
        yearHorizon: 1,
        title: "Làm Chủ Dinh Dưỡng & Hồi Phục",
        subtitle: "Năm 1 • Chương 2 (90 Ngày)",
        theme: "Tối ưu bữa ăn, giãn cơ và phòng tránh chấn thương",
        milestoneSummary: "Chuẩn bị bữa ăn lành mạnh đều đặn và đạt cột mốc sức mạnh hoặc cự ly đầu tiên.",
        durationDays: 90,
        bossTitle: "Chinh Phục Mốc 10km Hoặc Mức Tạ Mục Tiêu Đầu Tiên",
        bossDescription:
          "Hoàn thành cự ly chạy 10km có bấm giờ hoặc đạt mức tạ mục tiêu với kỹ thuật chuẩn.",
        bossSkillId: "skill_nutrition_recovery",
      },
      {
        index: 3,
        yearHorizon: 2,
        title: "Tập Luyện Theo Chu Kỳ Bài Bản",
        subtitle: "Năm 2 • Chương Tăng Trưởng",
        theme: "Theo giáo án từng giai đoạn với kết quả đo lường rõ ràng",
        milestoneSummary: "Tập theo chu kỳ rõ ràng và tham gia một giải chạy hoặc thử thách địa phương.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Một Giải Chạy Hoặc Sự Kiện Thể Thao",
        bossDescription:
          "Chuẩn bị bài bản và về đích tại một giải bán marathon, thi đấu phong trào hoặc sự kiện thể lực.",
        bossSkillId: "skill_strength_training",
      },
      {
        index: 4,
        yearHorizon: 3,
        title: "Thể Chất & Tinh Thần Dẻo Dai",
        subtitle: "Năm 3 • Chuyên Sâu",
        theme: "Kết hợp phong độ cao với sức khỏe khớp lâu dài",
        milestoneSummary: "Giữ phong độ thể lực tốt song song với công việc/học tập mà không quá tải.",
        durationDays: 180,
        bossTitle: "Dẫn Dắt Một Buổi Chạy Hoặc Tập Nhóm",
        bossDescription:
          "Tổ chức hoặc đồng hành cùng bạn bè, câu lạc bộ trong một buổi tập định kỳ hằng tuần.",
        bossSkillId: "skill_training_community",
      },
      {
        index: 5,
        yearHorizon: 4,
        title: "Sức Bền & Làm Chủ Cơ Thể",
        subtitle: "Năm 4 • Mở Rộng",
        theme: "Tự tin chinh phục một thử thách thể chất lớn",
        milestoneSummary: "Chuẩn bị khoa học cho một mục tiêu thể hình hoặc sức bền đáng nhớ.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Mục Tiêu Thể Thao Dấu Ấn",
        bossDescription:
          "Hoàn thành marathon, ba môn phối hợp hoặc mục tiêu hình thể & sức mạnh nhiều tháng.",
        bossSkillId: "skill_daily_discipline",
      },
      {
        index: 6,
        yearHorizon: 5,
        title: "Sức Khỏe Bền Vững Sau 5 Năm",
        subtitle: "Năm 5 • Chương Tổng Kết",
        theme: "Sức mạnh, năng lượng và lối sống lành mạnh dài lâu",
        milestoneSummary: "Sống tràn đầy năng lượng với thói quen tập luyện và nghỉ ngơi vững chắc.",
        durationDays: 180,
        bossTitle: "Hoàn Thành Tổng Kết Sức Khỏe 5 Năm",
        bossDescription:
          "So sánh thể lực Ngày 1 với nhật ký sức khỏe, sức mạnh và thói quen ở Năm 5.",
        bossSkillId: "skill_strength_training",
      },
    ],
    dailyTemplates: [
      {
        id: "tpl_fit_1",
        title: "45p Tập sức mạnh hoặc cardio theo giáo án",
        description: "Hoàn thành 45 phút tập luyện kèm khởi động kỹ và ghi lại số hiệp hoặc quãng đường.",
        skillId: "skill_strength_training",
        xpReward: 55,
        difficulty: "medium",
        chapterIndex: 1,
      },
      {
        id: "tpl_fit_2",
        title: "20p Chuẩn bị bữa ăn & giãn cơ",
        description: "Chuẩn bị một bữa ăn cân bằng đủ đạm và dành 10 phút giãn cơ hồi phục cuối ngày.",
        skillId: "skill_nutrition_recovery",
        xpReward: 40,
        difficulty: "easy",
        chapterIndex: 1,
      },
      {
        id: "tpl_fit_3",
        title: "15p Ghi nhật ký tập & kiểm tra giấc ngủ",
        description: "Ghi lại kết quả buổi tập hôm nay, lượng nước đã uống và chốt giờ đi ngủ tối nay.",
        skillId: "skill_training_log",
        xpReward: 35,
        difficulty: "easy",
        chapterIndex: 1,
      },
    ],
    weeklyChallenge: {
      title: "Tham Gia 1 Buổi Chạy Hoặc Tập Cùng Bạn Bè",
      description:
        "Rủ một người bạn cùng tập, tham gia câu lạc bộ chạy/gym hoặc chia sẻ tổng kết tập luyện tuần.",
      skillId: "skill_training_community",
      xpReward: 110,
    },
  },
};

const DEFAULT_POLYMATH_BUILD_VI: ForgedBuild = {
  archetypeClass: "Người Phát Triển Toàn Diện",
  archetypeTitle: "Hành Trình Chương 1",
  archetypeBio:
    "Bạn đang xây dựng một cuộc sống cân bằng, vững vàng từng ngày một—cùng lúc phát triển kỹ năng chính, sức khỏe, việc học và các mối quan hệ hướng tới tầm nhìn 5 năm.",
  skills: [
    {
      id: "skill_core_craft",
      name: "Rèn Kỹ Năng Cốt Lõi",
      icon: "hammer",
      description: "Thực hành tập trung cho mục tiêu nghề nghiệp hoặc phát triển cá nhân 5 năm.",
      primaryAttribute: "craft",
      secondaryAttribute: "intellect",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_vitality_forge",
      name: "Sức Mạnh & Sức Khỏe",
      icon: "heart",
      description: "Tập luyện đều đặn, ăn uống cân bằng và giữ giấc ngủ lành mạnh.",
      primaryAttribute: "vitality",
      secondaryAttribute: "willpower",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_mind_library",
      name: "Đọc Sâu & Ghi Chú",
      icon: "book",
      description: "Đọc sách hữu ích, ghi chú ngắn gọn và rèn tư duy rõ ràng.",
      primaryAttribute: "intellect",
      secondaryAttribute: "craft",
      decayGraceDays: 3,
      chapterIndex: 1,
    },
    {
      id: "skill_social_courage",
      name: "Giao Tiếp & Mối Quan Hệ",
      icon: "megaphone",
      description: "Chủ động trò chuyện chân thành, kết nối và giữ chữ tín với mọi người.",
      primaryAttribute: "charisma",
      secondaryAttribute: "willpower",
      decayGraceDays: 4,
      chapterIndex: 1,
    },
    {
      id: "skill_iron_routine",
      name: "Kỷ Luật Mỗi Ngày",
      icon: "flame",
      description: "Hoàn thành kế hoạch đã đề ra kể cả vào những ngày ít năng lượng.",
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
      title: "Xây Nhịp Sống Hằng Ngày",
      subtitle: "Năm 1 • Chương 1 (90 Ngày)",
      theme: "Tạo những thói quen đơn giản, bền bỉ mỗi ngày",
      milestoneSummary: "Giữ giấc ngủ đều, tập thể dục và dành 1 giờ/ngày rèn kỹ năng cốt lõi.",
      durationDays: 90,
      bossTitle: "Hoàn Thành Dự Án Cột Mốc 90 Ngày",
      bossDescription:
        "Hoàn thành một cột mốc cụ thể hướng tới tầm nhìn 5 năm và lưu lại minh chứng thực tế.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 2,
      yearHorizon: 1,
      title: "Tăng Đà Tiến Bộ",
      subtitle: "Năm 1 • Chương 2 (90 Ngày)",
      theme: "Nâng tiêu chuẩn cá nhân và bước ra khỏi vùng an toàn",
      milestoneSummary: "Tăng gấp đôi số giờ tập trung mỗi tuần và đạt một mục tiêu thể lực đo được.",
      durationDays: 90,
      bossTitle: "Đạt Cột Mốc Thể Lực & Kỹ Năng Đầu Tiên",
      bossDescription:
        "Ghi nhận một kỷ lục cá nhân về thể lực song song với một dự án hoặc cột mốc học tập lớn.",
      bossSkillId: "skill_vitality_forge",
    },
    {
      index: 3,
      yearHorizon: 2,
      title: "Chiều Sâu Thay Vì Phân Tâm",
      subtitle: "Năm 2 • Chương Tập Trung",
      theme: "Đào sâu năng lực thật trong lĩnh vực trọng tâm",
      milestoneSummary: "Xây năng lực rõ ràng và kết nối với những người bạn đồng hành tích cực.",
      durationDays: 180,
      bossTitle: "Tạo Minh Chứng Năng Lực Thực Tế",
      bossDescription:
        "Đạt được một kỳ thực tập, vị trí mới, dự án khách hàng hoặc sản phẩm công khai được ghi nhận.",
      bossSkillId: "skill_core_craft",
    },
    {
      index: 4,
      yearHorizon: 3,
      title: "Chủ Động Đảm Nhận Trách Nhiệm",
      subtitle: "Năm 3 • Chương Tăng Trưởng",
      theme: "Dẫn dắt dự án, ổn định tài chính và mở rộng ảnh hưởng",
      milestoneSummary: "Làm chủ những mục tiêu lớn hơn và hỗ trợ người đi sau vài bước.",
      durationDays: 180,
      bossTitle: "Dẫn Dắt Trọn Vẹn Một Dự Án Ý Nghĩa",
      bossDescription:
        "Lập kế hoạch và hoàn thành một dự án tham vọng từ đầu đến cuối với kết quả rõ ràng.",
      bossSkillId: "skill_social_courage",
    },
    {
      index: 5,
      yearHorizon: 4,
      title: "Sức Mạnh Của Tích Lũy",
      subtitle: "Năm 4 • Bền Bỉ",
      theme: "Biến thói quen hằng ngày thành thành quả lâu dài",
      milestoneSummary: "Tận hưởng quả ngọt tích lũy từ sức khỏe, kỹ năng và sự tin cậy.",
      durationDays: 180,
      bossTitle: "Chinh Phục Một Thử Thách Cá Nhân Lớn",
      bossDescription:
        "Hoàn thành một mục tiêu đòi hỏi cao như giải chạy, đợt ra mắt lớn hoặc chứng chỉ nâng cao.",
      bossSkillId: "skill_iron_routine",
    },
    {
      index: 6,
      yearHorizon: 5,
      title: "Trưởng Thành Toàn Diện Sau 5 Năm",
      subtitle: "Năm 5 • Chương Tổng Kết",
      theme: "Sống đúng cuộc đời bạn đã hình dung từ Ngày 1",
      milestoneSummary: "Nhìn lại tầm nhìn Ngày 1 và thấy mình đã đi xa đến đâu.",
      durationDays: 180,
      bossTitle: "Hoàn Thành Tổng Kết Hành Trình 5 Năm",
      bossDescription:
        "Hoàn thành bản tổng kết Nhật ký Phát triển 5 năm với minh chứng thực tế ở cả 5 khía cạnh.",
      bossSkillId: "skill_core_craft",
    },
  ],
  dailyTemplates: [
    {
      id: "tpl_poly_1",
      title: "60p Tập trung rèn kỹ năng chính",
      description: "Dành 60 phút không điện thoại để thực hành kỹ năng quan trọng nhất giúp tiến tới tầm nhìn 5 năm.",
      skillId: "skill_core_craft",
      xpReward: 55,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_2",
      title: "35p Tập thể dục hoặc vận động tích cực",
      description: "Dành 35 phút tập sức mạnh, chạy bộ hoặc giãn cơ—giữ đơn giản nhưng đều đặn.",
      skillId: "skill_vitality_forge",
      xpReward: 40,
      difficulty: "medium",
      chapterIndex: 1,
    },
    {
      id: "tpl_poly_3",
      title: "25p Đọc sách & ghi 2 ý chính",
      description: "Đọc sách kiến thức hoặc tài liệu học trong 25 phút và viết lại 2 điểm đáng nhớ nhất.",
      skillId: "skill_mind_library",
      xpReward: 35,
      difficulty: "easy",
      chapterIndex: 1,
    },
  ],
  weeklyChallenge: {
    title: "Thực Hiện 1 Bước Kết Nối Chủ Động",
    description:
      "Chủ động nhắn cho một người bạn ngưỡng mộ, tham gia một buổi gặp gỡ/CLB hoặc có cuộc trò chuyện thẳng thắn bạn đang trì hoãn.",
    skillId: "skill_social_courage",
    xpReward: 110,
  },
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const normalizedHaystack = haystack.normalize("NFC");
  const normalizedKeyword = keyword.normalize("NFC");
  return new RegExp(
    `(?<![\\p{L}\\p{N}_])${escapeRegExp(normalizedKeyword)}(?![\\p{L}\\p{N}_])`,
    "iu"
  ).test(normalizedHaystack);
}

function clampText(value: string, maxLen: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function getWorkingStyleMethodHint(
  style: WorkingStyleProfileInput,
  lang: Language
): { buildHint: string; learnHint: string; rechargeHint: string } {
  if (lang === "vi") {
    const buildHint =
      style.stalledProject === "prototype_fast"
        ? "Bắt đầu bằng một bản nháp chạy được trong 15 phút đầu trước khi chỉnh sửa chi tiết."
        : style.stalledProject === "break_into_steps"
        ? "Chia việc thành 3 bước nhỏ rõ ràng và hoàn thành từng bước theo thứ tự."
        : "Trao đổi nhanh ý tưởng với một người bạn hoặc nói thành lời để gỡ nút thắt trước khi làm.";

    const learnHint =
      style.learningStyle === "build_and_break"
        ? "Học qua thực hành trực tiếp: thử làm, kiểm tra lỗi và sửa ngay trên sản phẩm thật."
        : style.learningStyle === "structured_study"
        ? "Đi theo giáo trình có cấu trúc, ghi chú rõ ràng và tự kiểm tra lại kiến thức."
        : "Tóm tắt lại như thể đang giảng cho người khác hoặc thảo luận cùng nhóm học.";

    const rechargeHint =
      style.pressureRecharge === "solo_quiet"
        ? "Giữ không gian yên tĩnh, không thông báo để giữ nhịp bền bỉ."
        : style.pressureRecharge === "physical_reset"
        ? "Kết hợp vận động ngắn để giải tỏa áp lực và nạp lại sự tỉnh táo."
        : "Gắn kết với cộng đồng hoặc bạn đồng hành để duy trì động lực tích cực.";

    return { buildHint, learnHint, rechargeHint };
  }

  const buildHint =
    style.stalledProject === "prototype_fast"
      ? "Start with a rough working prototype in the first 15 minutes before polishing details."
      : style.stalledProject === "break_into_steps"
      ? "Break the session into 3 concrete mini-steps and check them off in order."
      : "Talk the problem through aloud or bounce your plan off a peer before diving in.";

  const learnHint =
    style.learningStyle === "build_and_break"
      ? "Learn by building something small, testing where it breaks, and fixing it hands-on."
      : style.learningStyle === "structured_study"
      ? "Follow a structured sequence, take clean notes, and test yourself from memory."
      : "Summarize what you learn as if teaching a peer or discussing it out loud.";

  const rechargeHint =
    style.pressureRecharge === "solo_quiet"
      ? "Protect a quiet, notification-free window so you finish with energy intact."
      : style.pressureRecharge === "physical_reset"
      ? "Pair this with brief movement to clear stress and reset your focus."
      : "Share a quick check-in with a peer or community to keep momentum high.";

  return { buildHint, learnHint, rechargeHint };
}

export function generateFallbackBuild(
  vision5Yr: string,
  currentBaseline: string,
  lang: Language = "en",
  options?: {
    workingStyleProfile?: WorkingStyleProfileInput;
    psychProfile?: PsychProfileInput;
    planTier?: "free" | "pro";
  }
): ForgedBuild {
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

  const base = structuredClone(
    lang === "vi"
      ? bestPreset && bestScore > 0
        ? VI_PRESET_BUILDS[bestPreset.id]
        : DEFAULT_POLYMATH_BUILD_VI
      : bestPreset && bestScore > 0
      ? bestPreset.build
      : DEFAULT_POLYMATH_BUILD
  );

  if (options?.workingStyleProfile) {
    const hints = getWorkingStyleMethodHint(options.workingStyleProfile, lang);
    const hintOrder = [hints.buildHint, hints.learnHint, hints.rechargeHint];
    base.dailyTemplates = base.dailyTemplates.map((tpl, idx) => ({
      ...tpl,
      description: clampText(
        `${tpl.description} ${hintOrder[idx % hintOrder.length]}`,
        400
      ),
    }));
  }

  if (options?.planTier === "pro" && options?.psychProfile) {
    const psych = options.psychProfile;
    const primaryStrength =
      psych.coreStrengthsSummary[0] ??
      psych.viaTop5[0] ??
      (lang === "vi" ? "điểm mạnh cốt lõi" : "your core strengths");
    const growthEdge =
      psych.growthEdgeSummary.trim() ||
      (lang === "vi"
        ? "rèn kỹ năng cân bằng để tránh điểm mù"
        : "building a deliberate counterweight habit");

    const lastIdx = base.dailyTemplates.length - 1;
    base.dailyTemplates = base.dailyTemplates.map((tpl, idx) => {
      const isGrowthEdge = idx === lastIdx;
      const roleNote = isGrowthEdge
        ? lang === "vi"
          ? `Góc tăng trưởng (20%): ${growthEdge}.`
          : `Growth edge (20%): ${growthEdge}.`
        : lang === "vi"
        ? `Phát huy điểm mạnh (80%): vận dụng ${primaryStrength}.`
        : `Core strength (80%): lean into ${primaryStrength}.`;

      return {
        ...tpl,
        questRole: isGrowthEdge ? "growth_edge" : "strength_core",
        description: clampText(`${tpl.description} ${roleNote}`, 400),
      };
    });
  }

  return base;
}

export function generateFallbackRecalibration(
  input: RecalibratePathRequest
): RecalibratedPath {
  const isVi = input.language === "vi";
  const skills = input.skills;
  const s0 = skills[0];
  const s1 = skills[1] ?? s0;
  const s2 = skills[2] ?? s0;
  const sEdge = skills[3] ?? skills[skills.length - 1] ?? s0;

  const strength1 =
    input.psychProfile.coreStrengthsSummary[0]?.trim() ||
    input.psychProfile.viaTop5[0]?.trim() ||
    (isVi ? "điểm mạnh cốt lõi của bạn" : "your core strengths");
  const strength2 =
    input.psychProfile.coreStrengthsSummary[1]?.trim() ||
    input.psychProfile.viaTop5[1]?.trim() ||
    strength1;
  const growthEdge =
    input.psychProfile.growthEdgeSummary.trim() ||
    (isVi
      ? "rèn kỹ năng đối trọng để giữ cân bằng và bứt phá"
      : "practicing a deliberate counterweight habit to close blind spots");

  const styleHints = input.workingStyleProfile
    ? getWorkingStyleMethodHint(input.workingStyleProfile, input.language)
    : null;

  const chIdx = input.activeChapterIndex;

  if (isVi) {
    return {
      bossTitle: clampText(
        `Hoàn Thành Cột Mốc ${input.activeChapterTitle} Bằng Điểm Mạnh Cốt Lõi`,
        160
      ),
      bossDescription: clampText(
        `Chốt một sản phẩm hoặc kết quả thực tế cho chương "${input.activeChapterTitle}" bằng cách phát huy ${strength1}, đồng thời rèn thêm một thói quen đối trọng: ${growthEdge}.`,
        400
      ),
      weeklyChallenge: {
        title: clampText(`Tổng Kết Tuần 80/20 Cho ${s0.name}`, 160),
        description: clampText(
          `Ghi lại 1 kết quả nổi bật đạt được nhờ ${strength1} và 1 lần bạn chủ động luyện góc tăng trưởng (${growthEdge}) trong tuần này.`,
          400
        ),
        skillId: s0.id,
        xpReward: 115,
      },
      dailyTemplates: [
        {
          id: "recal_core_1",
          title: clampText(`45p Tập trung phát huy điểm mạnh với ${s0.name}`, 160),
          description: clampText(
            `Dành 45 phút không xao nhãng để đẩy mạnh ${s0.name} theo hướng tận dụng ${strength1}.${styleHints ? ` ${styleHints.buildHint}` : ""}`,
            400
          ),
          skillId: s0.id,
          xpReward: 55,
          difficulty: "medium",
          chapterIndex: chIdx,
          questRole: "strength_core",
        },
        {
          id: "recal_core_2",
          title: clampText(`30p Thực hành chuyên sâu ${s1.name}`, 160),
          description: clampText(
            `Dành 30 phút rèn ${s1.name} gắn trực tiếp với mục tiêu "${input.activeChapterTitle}", tận dụng lợi thế ${strength2}.${styleHints ? ` ${styleHints.learnHint}` : ""}`,
            400
          ),
          skillId: s1.id,
          xpReward: 45,
          difficulty: "medium",
          chapterIndex: chIdx,
          questRole: "strength_core",
        },
        {
          id: "recal_core_3",
          title: clampText(`25p Củng cố nhịp bền vững cho ${s2.name}`, 160),
          description: clampText(
            `Hoàn thành một phiên 25 phút gọn gàng cho ${s2.name} để giữ đà tiến đều đặn mỗi ngày.${styleHints ? ` ${styleHints.rechargeHint}` : ""}`,
            400
          ),
          skillId: s2.id,
          xpReward: 35,
          difficulty: "easy",
          chapterIndex: chIdx,
          questRole: "strength_core",
        },
        {
          id: "recal_edge_1",
          title: clampText(`20p Rèn góc tăng trưởng cùng ${sEdge.name}`, 160),
          description: clampText(
            `Bài tập đối trọng có chủ đích (20%): dành 20 phút thực hành ${sEdge.name} tập trung vào "${growthEdge}" và ghi lại 1 điều rút ra.`,
            400
          ),
          skillId: sEdge.id,
          xpReward: 45,
          difficulty: "hard",
          chapterIndex: chIdx,
          questRole: "growth_edge",
        },
      ],
    };
  }

  return {
    bossTitle: clampText(
      `Deliver Your ${input.activeChapterTitle} Milestone Using Core Strengths`,
      160
    ),
    bossDescription: clampText(
      `Ship one concrete, verifiable deliverable for "${input.activeChapterTitle}" by leaning into ${strength1}, while deliberately practicing your growth edge: ${growthEdge}.`,
      400
    ),
    weeklyChallenge: {
      title: clampText(`80/20 Weekly Review for ${s0.name}`, 160),
      description: clampText(
        `Log one concrete win powered by ${strength1} and one deliberate rep on your growth edge (${growthEdge}) this week.`,
        400
      ),
      skillId: s0.id,
      xpReward: 115,
    },
    dailyTemplates: [
      {
        id: "recal_core_1",
        title: clampText(`45m Core-Strength Focus on ${s0.name}`, 160),
        description: clampText(
          `Spend 45 distraction-free minutes advancing ${s0.name} by leaning directly into ${strength1}.${styleHints ? ` ${styleHints.buildHint}` : ""}`,
          400
        ),
        skillId: s0.id,
        xpReward: 55,
        difficulty: "medium",
        chapterIndex: chIdx,
        questRole: "strength_core",
      },
      {
        id: "recal_core_2",
        title: clampText(`30m Applied Practice in ${s1.name}`, 160),
        description: clampText(
          `Spend 30 focused minutes practicing ${s1.name} toward "${input.activeChapterTitle}" using ${strength2}.${styleHints ? ` ${styleHints.learnHint}` : ""}`,
          400
        ),
        skillId: s1.id,
        xpReward: 45,
        difficulty: "medium",
        chapterIndex: chIdx,
        questRole: "strength_core",
      },
      {
        id: "recal_core_3",
        title: clampText(`25m Steady Momentum Block for ${s2.name}`, 160),
        description: clampText(
          `Complete a clean 25-minute block on ${s2.name} to keep your daily rhythm consistent.${styleHints ? ` ${styleHints.rechargeHint}` : ""}`,
          400
        ),
        skillId: s2.id,
        xpReward: 35,
        difficulty: "easy",
        chapterIndex: chIdx,
        questRole: "strength_core",
      },
      {
        id: "recal_edge_1",
        title: clampText(`20m Growth-Edge Rep in ${sEdge.name}`, 160),
        description: clampText(
          `Deliberate counterweight practice (20%): spend 20 minutes on ${sEdge.name} targeting "${growthEdge}" and note one concrete takeaway.`,
          400
        ),
        skillId: sEdge.id,
        xpReward: 45,
        difficulty: "hard",
        chapterIndex: chIdx,
        questRole: "growth_edge",
      },
    ],
  };
}

export function generateFallbackPunishment(
  params: {
    missedQuestTitles: string[];
    missedSkillName: string;
    comfortBoundaries: ComfortBoundaries;
    language?: Language;
  },
  lang?: Language
) {
  const { missedSkillName, comfortBoundaries } = params;
  const resolvedLang: Language = lang ?? params.language ?? "en";
  const mins =
    comfortBoundaries.intensity === "spartan"
      ? 90
      : comfortBoundaries.intensity === "demanding"
      ? 60
      : 45;
  const physMins = comfortBoundaries.intensity === "spartan" ? "35" : "25";

  const candidates: Array<{
    category: "focus" | "physical" | "social";
    title: string;
    description: string;
    rationale: string;
  }> =
    resolvedLang === "vi"
      ? [
          {
            category: "focus",
            title: `${mins}p Tập trung sâu không gián đoạn`,
            description: `Đặt điện thoại sang phòng khác và dành ${mins} phút tập trung rèn luyện ${missedSkillName}. Ghi lại chính xác những gì bạn đã hoàn thành.`,
            rationale: "Giúp bạn lấy lại nhịp ngay lập tức sau một ngày lỡ kế hoạch.",
          },
          {
            category: "physical",
            title: `${physMins}p Đi bộ nhanh hoặc chạy bộ không điện thoại + 15p Ôn lại`,
            description: `Hoàn thành ${physMins} phút đi bộ nhanh, chạy bộ hoặc tập thể lực không đeo tai nghe, sau đó dành 15 phút ôn lại ${missedSkillName}.`,
            rationale: "Dùng vận động để nạp lại năng lượng và đưa bạn trở lại đúng nhịp.",
          },
          {
            category: "social",
            title: "Gửi 1 tin nhắn cập nhật tiến độ",
            description: `Nhắn cho một người bạn, bạn học hoặc mentor về việc bạn đang làm với ${missedSkillName}, hỏi một câu cụ thể và chia sẻ bước tiếp theo trong 48 giờ tới.`,
            rationale: "Tạo sự đồng hành thực tế để bạn không bị chững lại một mình.",
          },
        ]
      : [
          {
            category: "focus",
            title: `${mins}m Uninterrupted Focus Session`,
            description: `Put your phone in another room and spend ${mins} focused minutes practicing ${missedSkillName}. Write down exactly what you completed.`,
            rationale: "Rebuilds momentum right away after a missed day.",
          },
          {
            category: "physical",
            title: `${physMins}m Unplugged Outdoor Walk or Run + 15m Review`,
            description: `Complete a ${physMins}-minute brisk walk, run, or bodyweight workout without headphones, then spend 15 minutes reviewing ${missedSkillName}.`,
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

type TimeBucketKey = "morning" | "afternoon" | "evening" | "lateNight";
type ObstacleBucketKey = "screens" | "fatigue" | "procrastination" | "schedule";

const VERDICT_OBSTACLE_BUCKETS: Array<{
  key: ObstacleBucketKey;
  keywords: string[];
}> = [
  {
    key: "screens",
    keywords: [
      "scroll",
      "phone",
      "youtube",
      "tiktok",
      "gaming",
      "game",
      "screen",
      "feed",
      "distract",
      "social",
      "lướt",
      "điện thoại",
      "mạng xã hội",
      "màn hình",
      "phân tâm",
    ],
  },
  {
    key: "fatigue",
    keywords: [
      "tired",
      "sleep",
      "fatigue",
      "exhausted",
      "late",
      "burnout",
      "energy",
      "mệt",
      "buồn ngủ",
      "thức khuya",
      "ngủ muộn",
      "kiệt sức",
      "thiếu ngủ",
    ],
  },
  {
    key: "procrastination",
    keywords: [
      "perfect",
      "procrastin",
      "overthink",
      "overwhelm",
      "stuck",
      "avoid",
      "resistance",
      "trì hoãn",
      "cầu toàn",
      "suy nghĩ quá nhiều",
      "quá tải",
      "chần chừ",
      "ngại bắt đầu",
    ],
  },
  {
    key: "schedule",
    keywords: [
      "exam",
      "midterm",
      "class",
      "lecture",
      "dinner",
      "roommate",
      "busy",
      "meeting",
      "deadline",
      "kỳ thi",
      "kiểm tra",
      "bận",
      "họp",
      "lịch dày",
      "tăng ca",
    ],
  },
];

function isMeaningfulObstacleNote(note?: string): boolean {
  const trimmed = note?.trim() ?? "";
  if (trimmed.length <= 4) return false;
  const lower = trimmed.toLowerCase();
  return (
    lower !== "none" &&
    lower !== "none noted." &&
    lower !== "none noted" &&
    lower !== "không ghi nhận." &&
    lower !== "không ghi nhận" &&
    lower !== "không có"
  );
}

function getTimeBucket(hour: number): TimeBucketKey {
  if (hour >= 5 && hour <= 11) return "morning";
  if (hour >= 12 && hour <= 17) return "afternoon";
  if (hour >= 18 && hour <= 23) return "evening";
  return "lateNight";
}

function buildBehavioralObservationVerdict(
  params: {
    dayStatus: "disciplined" | "partial" | "missed" | "inn_rest";
    completedCount: number;
    missedCount: number;
    streak: number;
    obstacleNote?: string;
    disciplineRating?: number;
    recentHistory: RecentHistoryDay[];
  },
  resolvedLang: Language
): string {
  const history = params.recentHistory;
  const totalDays = history.length + 1;

  // 1. Repeated skipped quests across recent days
  const skippedMap = new Map<string, { title: string; count: number }>();
  for (const day of history) {
    const seenToday = new Set<string>();
    for (const rawTitle of day.skippedQuestTitles ?? []) {
      const cleaned = rawTitle.trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seenToday.has(key)) continue;
      seenToday.add(key);
      const prev = skippedMap.get(key);
      skippedMap.set(key, {
        title: prev?.title ?? cleaned,
        count: (prev?.count ?? 0) + 1,
      });
    }
  }
  const topSkipped = [...skippedMap.values()].sort((a, b) => b.count - a.count)[0];

  // 2. Recurring obstacle keywords across recent days + today
  const obstacleNotes = [
    ...history.map((d) => d.obstacleNote),
    params.obstacleNote,
  ].filter(isMeaningfulObstacleNote) as string[];

  const topObstacle = VERDICT_OBSTACLE_BUCKETS.map((bucket) => ({
    key: bucket.key,
    count: obstacleNotes.filter((note) =>
      bucket.keywords.some((kw) => matchesKeyword(note, kw))
    ).length,
  })).sort((a, b) => b.count - a.count)[0];

  // 3. Time-of-day completion cluster across recent days
  const bucketCounts: Record<TimeBucketKey, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    lateNight: 0,
  };
  let totalHours = 0;
  for (const day of history) {
    for (const hour of day.completedHoursLocal ?? []) {
      if (Number.isInteger(hour) && hour >= 0 && hour <= 23) {
        bucketCounts[getTimeBucket(hour)] += 1;
        totalHours += 1;
      }
    }
  }
  const sortedBuckets = (Object.entries(bucketCounts) as Array<[TimeBucketKey, number]>).sort(
    (a, b) => b[1] - a[1]
  );
  const topTimeBucket = sortedBuckets[0];
  const topTimePct =
    totalHours > 0 ? Math.round((topTimeBucket[1] / totalHours) * 100) : 0;
  const hasTimeCluster = totalHours >= 3 && topTimeBucket[1] >= 2 && topTimePct >= 60;

  // Pick the sharpest grounded behavioral observation
  if (topSkipped && topSkipped.count >= 2) {
    if (resolvedLang === "vi") {
      return `Trong ${totalDays} ngày qua, nhiệm vụ "${topSkipped.title}" đã bị bỏ lỡ ${topSkipped.count} lần—dấu hiệu cho thấy lực cản nằm ở bước khởi động chứ không phải khả năng của bạn. Ngày mai, hãy thu gọn bước mở đầu xuống 10 phút và làm nó ngay sau nhiệm vụ bạn hoàn thành đều nhất.`;
    }
    return `Over the last ${totalDays} days, "${topSkipped.title}" was left unfinished ${topSkipped.count} times, which usually points to start-up friction rather than low willpower. Tomorrow, shrink its opening step to 10 minutes and anchor it right after a quest you already finish reliably.`;
  }

  if (topObstacle && topObstacle.count >= 2) {
    if (resolvedLang === "vi") {
      const obstacleCopy: Record<ObstacleBucketKey, string> = {
        screens: `Màn hình và điện thoại đã làm gián đoạn đà tiến của bạn trong ${topObstacle.count} ngày gần đây. Ngày mai, hãy đặt điện thoại sang phòng khác trong 30 phút đầu của nhiệm vụ quan trọng nhất.`,
        fatigue: `Tình trạng mệt mỏi hoặc thức khuya đã lặp lại trong ${topObstacle.count} ngày gần đây và kéo tụt nhịp hoàn thành nhiệm vụ. Ngày mai, hãy chốt một nhiệm vụ cốt lõi trước khi năng lượng giảm vào buổi tối và cố định giờ tắt màn hình sớm hơn 30 phút.`,
        procrastination: `Sự chần chừ hoặc quá tải khi bắt đầu đã xuất hiện trong ${topObstacle.count} ngày gần đây. Ngày mai, hãy tách nhiệm vụ khó nhất thành một bước đầu 10 phút thật rõ ràng trước khi bấm giờ.`,
        schedule: `Lịch trình bận rộn và các việc phát sinh đã lặp lại trong ${topObstacle.count} ngày gần đây. Ngày mai, hãy khóa cứng một khung 25 phút không thể dời trên lịch cho nhiệm vụ ưu tiên số một.`,
      };
      return obstacleCopy[topObstacle.key];
    }
    const obstacleCopy: Record<ObstacleBucketKey, string> = {
      screens: `Phone or screen distractions showed up in ${topObstacle.count} of your last ${totalDays} check-ins. Tomorrow, leave your phone in another room for the first 30 minutes of your top quest.`,
      fatigue: `Low energy or late nights showed up in ${topObstacle.count} of your last ${totalDays} check-ins. Tomorrow, knock out one core quest earlier in the day and set a firm 30-minute earlier wind-down cutoff.`,
      procrastination: `Start-up resistance or overthinking appeared in ${topObstacle.count} of your last ${totalDays} check-ins. Tomorrow, define a single 10-minute opening step for your hardest quest before starting the timer.`,
      schedule: `Packed schedules or unexpected commitments disrupted ${topObstacle.count} of your last ${totalDays} days. Tomorrow, block one protected 25-minute slot on your calendar for your highest-priority quest.`,
    };
    return obstacleCopy[topObstacle.key];
  }

  if (hasTimeCluster) {
    const totalMissedRecent =
      history.reduce((sum, d) => sum + d.missedCount, 0) + params.missedCount;
    if (resolvedLang === "vi") {
      const clusterCopy: Record<TimeBucketKey, string> = {
        morning:
          totalMissedRecent > 0
            ? `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ hoàn thành của bạn rơi vào buổi sáng (5h–11h), còn các việc để sang cuối ngày dễ bị chững lại. Ngày mai, hãy đưa nhiệm vụ khó nhất lên trước 11h trưa.`
            : `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ của bạn được chốt gọn vào buổi sáng (5h–11h)—đó rõ ràng là khung giờ tập trung mạnh nhất của bạn. Ngày mai, tiếp tục bảo vệ khung sáng đó cho nhiệm vụ cốt lõi trước khi mở tin nhắn.`,
        afternoon: `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ hoàn thành của bạn tập trung vào buổi chiều (12h–17h). Ngày mai, hãy giữ nguyên khung giờ vàng buổi chiều này cho nhiệm vụ đòi hỏi tập trung sâu nhất.`,
        evening:
          totalMissedRecent > 0
            ? `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ của bạn chỉ được hoàn thành vào buổi tối (18h–23h), khiến lịch cuối ngày dễ bị dồn. Ngày mai, hãy đẩy sớm một nhiệm vụ ngắn lên trước 12h để giảm áp lực buổi tối.`
            : `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ hoàn thành của bạn rơi vào buổi tối (18h–23h). Ngày mai, hãy chuẩn bị sẵn không gian làm việc từ trước 18h để bước vào phiên tập trung nhanh hơn.`,
        lateNight: `Trong ${totalDays} ngày qua, ${topTimePct}% nhiệm vụ hoàn thành của bạn diễn ra vào khuya muộn (0h–4h), dễ làm bào mòn sức bền cho hôm sau. Ngày mai, hãy kéo sớm ít nhất một nhiệm vụ cốt lõi lên trước 21h để bảo vệ giấc ngủ.`,
      };
      return clusterCopy[topTimeBucket[0]];
    }
    const clusterCopy: Record<TimeBucketKey, string> = {
      morning:
        totalMissedRecent > 0
          ? `Over the last ${totalDays} days, ${topTimePct}% of your finished quests landed in the morning (5–11 AM), while work left for later tends to stall. Tomorrow, place your hardest quest inside that pre-noon window.`
          : `Over the last ${totalDays} days, ${topTimePct}% of your finished quests landed in the morning (5–11 AM)—clearly your sharpest execution window. Tomorrow, protect that morning slot for your highest-leverage quest before checking messages.`,
      afternoon: `Over the last ${totalDays} days, ${topTimePct}% of your finished quests clustered in the afternoon (12–5 PM). Tomorrow, reserve that afternoon window for your heaviest focus block instead of routine admin.`,
      evening:
        totalMissedRecent > 0
          ? `Over the last ${totalDays} days, ${topTimePct}% of your finished quests happened in the evening (6–11 PM), leaving little margin when nights get busy. Tomorrow, pull one quick quest before noon to take pressure off your evening.`
          : `Over the last ${totalDays} days, ${topTimePct}% of your finished quests happened in the evening (6–11 PM). Tomorrow, stage your workspace before 6 PM so you drop straight into that evening rhythm.`,
      lateNight: `Over the last ${totalDays} days, ${topTimePct}% of your finished quests happened late at night (12–4 AM), which quietly drains next-day energy. Tomorrow, pull at least one core quest before 9 PM so you protect your sleep.`,
    };
    return clusterCopy[topTimeBucket[0]];
  }

  // Fallback grounded multi-day observation (completion & discipline consistency, no generic cheerleading)
  const consistentPrior = history.filter(
    (d) => d.status === "disciplined" || d.status === "inn_rest"
  ).length;
  const consistentTotal =
    consistentPrior +
    (params.dayStatus === "disciplined" || params.dayStatus === "inn_rest" ? 1 : 0);
  const ratings = [
    ...history.map((d) => d.disciplineRating),
    ...(typeof params.disciplineRating === "number" ? [params.disciplineRating] : []),
  ];
  const avgRating =
    ratings.length > 0
      ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1)
      : "3.0";

  if (resolvedLang === "vi") {
    if (params.dayStatus === "inn_rest") {
      return `Bạn đang giữ nhịp ổn định ${consistentTotal}/${totalDays} ngày gần đây (kỷ luật trung bình ${avgRating}/5) và tối nay là ngày nghỉ có kế hoạch. Hãy nghỉ ngơi trọn vẹn để sáng mai mở đầu bằng nhiệm vụ ngắn nhất lấy đà ngay.`;
    }
    return `Trong ${totalDays} ngày gần đây, bạn giữ vững kỷ luật ${consistentTotal}/${totalDays} ngày với mức tự đánh giá trung bình ${avgRating}/5. Ngày mai, hãy chọn sẵn giờ bắt đầu cố định cho nhiệm vụ đầu tiên ngay từ sáng để giảm do dự.`;
  }
  if (params.dayStatus === "inn_rest") {
    return `You have stayed consistent on ${consistentTotal} of the last ${totalDays} days (average discipline ${avgRating}/5), and tonight is a planned rest. Recharge fully tonight and open tomorrow with your quickest quest to restart momentum cleanly.`;
  }
  return `Across the last ${totalDays} days, you held your rhythm on ${consistentTotal} of ${totalDays} days with an average discipline rating of ${avgRating}/5. Tomorrow, lock in one fixed start time for your first quest so execution does not depend on mood.`;
}

export function generateFallbackCampfireVerdict(
  params: {
    archetypeClass: string;
    dayStatus: "disciplined" | "partial" | "missed" | "inn_rest";
    completedCount: number;
    missedCount: number;
    streak: number;
    winNote?: string;
    obstacleNote?: string;
    disciplineRating?: number;
    recentHistory?: RecentHistoryDay[];
    language?: Language;
  },
  lang?: Language
): string {
  const resolvedLang: Language = lang ?? params.language ?? "en";

  if (params.recentHistory && params.recentHistory.length >= 2) {
    return buildBehavioralObservationVerdict(
      {
        dayStatus: params.dayStatus,
        completedCount: params.completedCount,
        missedCount: params.missedCount,
        streak: params.streak,
        obstacleNote: params.obstacleNote,
        disciplineRating: params.disciplineRating,
        recentHistory: params.recentHistory,
      },
      resolvedLang
    );
  }

  if (resolvedLang === "vi") {
    if (params.dayStatus === "inn_rest") {
      return "Hôm nay là ngày nghỉ có kế hoạch của bạn. Hãy nghỉ ngơi thật tốt tối nay để ngày mai quay lại các nhiệm vụ với tinh thần sảng khoái.";
    }
    if (params.dayStatus === "disciplined") {
      return `Hoàn thành trọn vẹn ${params.completedCount} nhiệm vụ trong ngày (chuỗi ${params.streak} ngày liên tiếp). Chính những ngày đều đặn như hôm nay sẽ biến tầm nhìn 5 năm thành hiện thực.`;
    }
    if (params.dayStatus === "partial") {
      return `Hôm nay bạn đã tạo ra tiến bộ, chỉ còn ${params.missedCount} nhiệm vụ chưa xong. Hoàn thành bước lấy lại nhịp vào ngày mai để quay lại quỹ đạo ngay nhé.`;
    }
    return "Hôm nay hơi chệch nhịp một chút—đừng tự trách mình, chỉ cần thành thật làm lại. Hoàn thành bước lấy lại nhịp ngày mai kèm ghi chú minh chứng để khởi động lại đà tiến.";
  }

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

export const generateFallbackVerdict = generateFallbackCampfireVerdict;
