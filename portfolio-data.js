// Default portfolio dataset — can be permanently updated by exporting portfolio-data.json
// from the passcode-locked Owner Studio, or edited live in-browser via localStorage.
window.DEFAULT_PORTFOLIO_DATA = {
  education: [
    {
      id: 'edu-btech',
      title: 'B.Tech in Computer Science',
      institution: 'Rungta International Skills University',
      badge: 'UNDERGRADUATE',
      meta: 'CORE // COMPUTER SCIENCE & ENGINEERING'
    },
    {
      id: 'edu-10th',
      title: 'Class X (10th Standard)',
      institution: 'DAV Public School, Titilagarh',
      badge: 'FOUNDATION',
      meta: 'SECONDARY EDUCATION // TITILAGARH'
    }
  ],
  wardrobe: [
    {
      id: 'w-hoodie',
      code: 'GARMENT // 01',
      category: 'APPAREL',
      title: 'Matte Black Hoodie [SYS.01]',
      subtitle: 'Heavyweight Techwear Pullover',
      spec: 'Standard uniform shell worn in the Unmask Trail hero. Minimal matte seams, neutral charcoal-black tone (#1B1C1F), zero distraction.',
      tags: ['TECHWEAR', 'UNIFORM', 'SYS.01'],
      actionLabel: 'TOGGLE UNMASK ABOVE ↑',
      actionType: 'unmask'
    },
    {
      id: 'w-python',
      code: 'GARMENT // 02',
      category: 'STACK',
      title: 'Python Core Runtime',
      subtitle: 'Microsoft Certified · Programming',
      spec: 'Algorithmic problem solving, automation scripts, data structures, and backend scripting backed by Microsoft Coursera verification.',
      tags: ['PYTHON', 'MICROSOFT', 'BACKEND'],
      actionLabel: 'INSPECT CERT ↗',
      actionType: 'cert',
      actionTarget: 'cert-msft'
    },
    {
      id: 'w-web',
      code: 'GARMENT // 03',
      category: 'STACK',
      title: 'Web Interface Layer',
      subtitle: 'IBM Certified · HTML / CSS / JS',
      spec: 'Responsive UI engineering, interactive WebGL/Canvas rendering, semantic accessibility, and modern JavaScript DOM architecture.',
      tags: ['HTML5', 'CSS3', 'JAVASCRIPT'],
      actionLabel: 'INSPECT CERT ↗',
      actionType: 'cert',
      actionTarget: 'cert-ibm'
    },
    {
      id: 'w-inv',
      code: 'GARMENT // 04',
      category: 'BUILDS',
      title: 'Inventory System Rig',
      subtitle: 'Deployed Build · GitHub',
      spec: 'Structured inventory tracking and stock-operations software deployed on GitHub under ujinex-510.',
      tags: ['GITHUB', 'INVENTORY', 'DEPLOYED'],
      actionLabel: 'OPEN REPO ↗',
      actionType: 'link',
      actionTarget: 'https://github.com/ujinex-510/01_Inventory-Management-System_RU-26-00109_1O_Ujwal-Kumar-Sinha'
    },
    {
      id: 'w-agent',
      code: 'GARMENT // 05',
      category: 'FIELD',
      title: 'Agentic AI & Cloud Pack',
      subtitle: 'Microsoft AI + AWS BUILDSPRINT',
      spec: 'Multi-step AI agent orchestration and rapid cloud sprint architecture built during Microsoft Agentic AI and AWS BUILDSPRINT hackathons.',
      tags: ['AGENTIC AI', 'AWS', 'CLOUD'],
      actionLabel: 'VIEW HACKATHONS ↓',
      actionType: 'scroll',
      actionTarget: '#hackathons'
    },
    {
      id: 'w-sih',
      code: 'GARMENT // 06',
      category: 'FIELD',
      title: 'National SIH Field Kit',
      subtitle: 'Smart India Hackathon',
      spec: 'National-level engineering sprint kit focused on rapid ideation, system architecture, and solution pitching.',
      tags: ['SIH', 'NATIONAL', 'PROTOTYPE'],
      actionLabel: 'VIEW HACKATHONS ↓',
      actionType: 'scroll',
      actionTarget: '#hackathons'
    }
  ],
  projects: [
    {
      id: 'prj-inv',
      title: 'Inventory Management System',
      status: 'DEPLOYED ON GITHUB',
      stack: 'GitHub · Web / Stock Operations',
      description: 'Structured inventory tracking and stock-operations application built and published to GitHub for reliable item cataloging and workflow management.',
      url: 'https://github.com/ujinex-510/01_Inventory-Management-System_RU-26-00109_1O_Ujwal-Kumar-Sinha'
    }
  ],
  hackathons: [
    {
      id: 'hck-sih',
      title: 'National Level Smart India Hackathon',
      badge: 'NATIONAL LEVEL',
      date: 'SIH',
      description: 'Participated in the Smart India Hackathon (SIH), tackling real-world engineering problem statements under national-level evaluation.'
    },
    {
      id: 'hck-msft',
      title: 'Microsoft Agentic AI Hackathon',
      badge: 'AGENTIC AI',
      date: 'MICROSOFT',
      description: 'Participated in the Microsoft Agentic AI Hackathon, exploring autonomous multi-step AI agent workflows and intelligent tooling.'
    },
    {
      id: 'hck-aws',
      title: 'AWS BUILDSPRINT Hackathon',
      badge: 'CLOUD SPRINT',
      date: 'AWS',
      description: 'Participated in the AWS BUILDSPRINT Hackathon, rapidly architecting and iterating on cloud-backed application solutions.'
    }
  ],
  certifications: [
    {
      id: 'cert-ibm',
      title: 'Introduction to HTML, CSS, & JavaScript',
      issuer: 'IBM · Coursera',
      date: 'Nov 7, 2026',
      category: 'Web Development',
      image: 'assets/cert-ibm-webdev.jpg',
      verifyUrl: 'https://coursera.org/verify/FC5OSTJ3XURF'
    },
    {
      id: 'cert-msft',
      title: 'Python Programming Fundamentals',
      issuer: 'Microsoft · Coursera',
      date: 'Nov 7, 2026',
      category: 'Python',
      image: 'assets/cert-microsoft-python.jpg',
      verifyUrl: 'https://coursera.org/verify/ZUFT1XWTUF22'
    }
  ],
  linkedinPosts: [
    {
      id: 'li-sih',
      category: 'HACKATHONS',
      date: 'DISPATCH // 01',
      title: 'National Level Smart India Hackathon',
      excerpt: 'Representing Rungta International Skills University in the National Level Smart India Hackathon — collaborating on structured problem solving and rapid prototyping.',
      tags: ['#SmartIndiaHackathon', '#SIH', '#ComputerScience'],
      image: '',
      postUrl: 'https://www.linkedin.com/in/ujjwal-sinha-803a1a428/'
    },
    {
      id: 'li-agentic',
      category: 'HACKATHONS',
      date: 'DISPATCH // 02',
      title: 'Microsoft Agentic AI & AWS BUILDSPRINT',
      excerpt: 'Building and shipping across two intensive developer sprints: exploring autonomous multi-step workflows in Microsoft Agentic AI and cloud architectures in AWS BUILDSPRINT.',
      tags: ['#AgenticAI', '#AWSBuildSprint', '#Hackathon'],
      image: '',
      postUrl: 'https://www.linkedin.com/in/ujjwal-sinha-803a1a428/'
    },
    {
      id: 'li-certs',
      category: 'CERTIFICATIONS',
      date: 'DISPATCH // 03',
      title: 'IBM Web Dev & Microsoft Python Certified',
      excerpt: 'Completed Introduction to HTML, CSS, & JavaScript (IBM) and Python Programming Fundamentals (Microsoft) on Coursera — strengthening full-stack and Python foundations.',
      tags: ['#IBM', '#Microsoft', '#Python', '#WebDevelopment'],
      image: 'assets/cert-ibm-webdev.jpg',
      postUrl: 'https://www.linkedin.com/in/ujjwal-sinha-803a1a428/'
    },
    {
      id: 'li-inv',
      category: 'PROJECTS',
      date: 'DISPATCH // 04',
      title: 'Inventory Management System Live on GitHub',
      excerpt: 'Deployed my Inventory Management System project on GitHub (ujinex-510). More full-stack and AI-driven builds are actively in the pipeline.',
      tags: ['#GitHub', '#InventorySystem', '#BuildInPublic'],
      image: '',
      postUrl: 'https://www.linkedin.com/in/ujjwal-sinha-803a1a428/'
    }
  ]
};
