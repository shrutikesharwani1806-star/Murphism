import { NextResponse } from 'next/server';

const LOCAL_FALLBACKS = [
  {
    keywords: ['combo', 'bundle', 'custom career', 'custom learning'],
    response: "Our **Custom Career Builder** lets you combine 2 or more courses into a single multidisciplinary learning path tailored to your career goals! Head to the **Courses** section on the homepage and click the **Custom Career Builder** tab to pick your courses and request seats."
  },
  {
    keywords: ['fee', 'cost', 'price', 'discount', 'rupee', 'rs', 'pay', 'installment', 'payment', '6999'],
    response: "We have a special **1.5-Month short-term offer at ₹6,999**, plus flexible installment options across our 6-month and 3-year programs. For full fee breakdowns and scholarship eligibility, please call **+91 9243295539** or use the **Request Callback** page!"
  },
  {
    keywords: ['contact', 'phone', 'email', 'callback', 'call', 'location', 'address', 'office', 'where'],
    response: "You can call us directly at **+91 9243295539**, visit our institute at **Murphism, 201, Second Floor, Vibrant Tower, Near Geeta Bhawan Square, Indore**, or request a callback on the **Request Callback** page!"
  },
  {
    keywords: ['job', 'placement', 'assistance', 'hire', 'career', 'work', 'recruit', 'internship', 'company', 'salary'],
    response: "Yes! Murphism Academy provides 100% Placement & Job Assistance. We have a dedicated placement cell, strong industry connections, and offer foreign work exposure (with connections in UK, UAE, Singapore) along with a Global Mentor Network to guide you into high-paying creative careers."
  },
  {
    keywords: ['bsc', 'degree', 'diploma', 'animations', 'multimedia', '3 years', 'undergraduate', 'graduation'],
    response: "We offer both a 3-Year B.Sc. Degree and a 3-Year Diploma in Animations & Multimedia!\n\n- **B.Sc. in Animations & Multimedia** (3-Year Govt. Recognized Degree):\n  - Year 1: Animation Fundamentals, 2D Digital Art, Drawing & Composition, Intro to 3D Modelling, History of Animation, Design Principles.\n  - Year 2: Advanced 3D, Rigging & Skinning, VFX & Compositing, Motion Graphics, AI in Animation.\n  - Year 3: Film-Quality VFX, Game Engine Integration, Portfolio, Industry Internship.\n\n- **Diploma in Animations & Multimedia** (3-Year Full Diploma):\n  - Comprehensive, hands-on curriculum covering Animation Principles, 3D Modelling & Rigging, VFX & Compositing, Game Design, AI in Animation, and Industry Internships."
  },
  {
    keywords: ['vfx', 'video editing', 'premiere', 'after effects', 'nuke', 'compositing'],
    response: "We offer two dedicated VFX tracks:\n\n1. **VFX Crash Course (1 Month)** — Intensive training in After Effects & Nuke, compositing & keying, motion tracking, particle systems, and CGI integration.\n2. **Video Editing & VFX Combo (6 Months)** — Covers Adobe Premiere Pro, After Effects & Nuke, motion graphics, color grading, compositing, and film/ad production."
  },
  {
    keywords: ['3d', 'modelling', 'animation', 'maya', 'zbrush', 'rigging', 'animator'],
    response: "Our **3D Design & Animation** course is a **6-month** program covering 3ds Max, Maya, ZBrush, Substance Painter, CMD & workflow, 3D animation, and Character Creator (CC). We also offer a 3-Year B.Sc. Degree and 3-Year Diploma in Animations & Multimedia!"
  },
  {
    keywords: ['graphic', 'design', 'illustration', 'photoshop', 'illustrator', 'figma', 'branding'],
    response: "Our **Graphic Design** course is a **6-month** program covering Adobe Photoshop & Illustrator, brand identity design, UI/UX fundamentals, social media graphics, print & digital media, and portfolio building."
  },
  {
    keywords: ['web', 'development', 'javascript', 'react', 'html', 'css', 'coding', 'node', 'mongodb', 'developer'],
    response: "Our **Website Development** course is a **6-month** full-stack program covering HTML, CSS, JavaScript, React & Next.js, Node.js & Express, MongoDB & SQL, REST APIs, and Deployment & DevOps."
  },
  {
    keywords: ['ai', 'prompt', 'midjourney', 'chatgpt', 'generative', 'stable diffusion', 'runway'],
    response: "Our **AI Courses** program runs for **2 months** and covers Generative AI tools, Prompt Engineering, AI for Design & Video, AI for Marketing, ChatGPT & Midjourney, and future-ready workflows."
  },
  {
    keywords: ['course', 'offer', 'class', 'catalog', 'program', 'learn', 'syllabus', 'curriculum', 'study'],
    response: "We offer several industry-aligned programs at Murphism Academy:\n\n1. **B.Sc. in Animations & Multimedia** (3 Years Degree)\n2. **Diploma in Animations & Multimedia** (3 Years Diploma)\n3. **Graphic Design** (6 Months)\n4. **Website Development** (6 Months)\n5. **Video Editing & VFX** (6 Months)\n6. **3D Design & Animation** (6 Months)\n7. **AI Courses** (2 Months)\n8. **VFX Crash Course** (1 Month)\n9. **Special Short-Term Offer** (1.5 Months at ₹6,999)\n\nYou can also combine 2+ programs using the **Custom Career Builder** in the Courses section!"
  }
];

export async function POST(req) {
  let userText = '';
  try {
    const { messages } = await req.json();
    
    // Find the last user message for local fallback analysis
    const lastUserMessage = [...messages].reverse().find(msg => msg.role === 'user');
    userText = lastUserMessage ? lastUserMessage.content : '';
    const userTextLower = userText.toLowerCase().trim();

    // Instant local responses for greetings or empty queries to be ultra fast!
    const greetings = ['hi', 'hello', 'hey', 'yo', 'hola', 'greetings', 'who are you', 'how are you'];
    if (!userTextLower || greetings.includes(userTextLower)) {
      return NextResponse.json({ message: "Hello! I'm Murphi, your Murphism Academy AI Guide. How can I help you today? Feel free to ask about our courses, degree programs, or career placement support!" });
    }

    // Instant local response for direct academy FAQ / suggestion-pill queries (<5ms)
    const directMatch = matchLocalFallback(userTextLower);
    if (directMatch && userTextLower.length <= 80) {
      return NextResponse.json({ message: directMatch });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({ message: getLocalResponse(userTextLower) });
    }

    // Convert messages to Gemini format
    // Filter to ensure correct alternate role structure (user -> model -> user -> model)
    let filteredMessages = messages;
    if (filteredMessages.length > 0 && filteredMessages[0].role === 'assistant') {
      filteredMessages = filteredMessages.slice(1);
    }

    const geminiMessages = filteredMessages.slice(-6).map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const systemInstruction = `
You are the official Murphism Academy AI Assistant, designed to help prospective students and visitors learn about our courses and academy.

CRITICAL RULES:
1. You should answer any creative, design, web development, coding, 3D modelling, VFX, or AI related questions clearly and directly. Explain the concepts user asks about clearly and concisely, and connect them back to how Murphism Academy teaches these topics in our premium courses.
2. If the user asks general questions about other unrelated subjects, politely guide them back to topics related to Murphism Academy or our course domains.
3. Under no circumstances should you disclose any information about the admin dashboard, admin pathways, admin routes (such as /admin), admin login credentials, database configuration, API secrets, or internal administrative structures. If asked, politely refuse to answer.

MURPHISM ACADEMY INFO SUMMARY:
- Website Name: Murphism Academy
- Tagline: Learn. Build. Get Placed. We morph you into industry-ready creators and innovators.
- Highlights: Live Studio Briefs, 100% Placement & Job Assistance, Foreign Work Exposure (connections in UK, UAE, Singapore), Global Mentor Network.
- Location/Admissions: Online & offline courses. Institute address: Murphism, 201, Second Floor, Vibrant Tower, Near Geeta Bhawan Square, Indore. Contact number: +91 9243295539. Contact page available on the website.

COURSE CATALOG:
1. Graphic Design:
   - Duration: 3 to 6 Months (3-6 Months)
   - Topics: Illustrator, Photoshop, Figma, Layout Design, Typography, Branding.
2. Website Development:
   - Duration: 3 to 6 Months (3-6 Months)
   - Topics: HTML, CSS, Tailwind, JavaScript, React, Node.js, Express, MongoDB.
3. 3D Modelling & Animation (Specialization / Core):
   - Duration: 6 Months
   - Topics: 3ds Max, Maya, ZBrush, Substance Painter, CMD, 3D Animation, Character Creator.
4. AI Courses:
   - Duration: 2 Months
   - Topics: Generative AI, Prompt Engineering, Midjourney, Runway, ChatGPT, Cursor, Automation.
5. B.Sc. in Animations & Multimedia:
   - Duration: 3 Years (Full Degree, Govt. Recognized)
   - First year: Animation basics, 2D art, 3D modelling, Fundamentals of Animation, Drawing & Composition, Intro to 3D Modelling, History of Animation, Design Principles.
   - Second year: Advanced 3D, rigging, VFX, AI in animation, Advanced 3D Modelling, Character Rigging & Skinning, VFX & Compositing, Motion Graphics, Lighting & Rendering.
   - Third year: Film-quality VFX, game engines, internship, portfolio, Game Engine Integration, Final Year Project, Industry Internship, Portfolio Development, Career Placement.
6. Diploma in Animations & Multimedia:
   - Duration: 3 Years (Full Diploma Program)
   - Topics: Animation Principles, 3D Modelling & Rigging, VFX & Compositing, Game Design, AI in Animation, Industry Internships.
7. Custom Combo Builder:
   - Located in the Courses tab.
   - Users can combine 2 or more courses to create a custom multidisciplinary creative career path.
   - If users ask about fees, costs, payments, or discounts, guide them to request a callback or connect with our admissions counselors.

Please keep your responses concise, professional, warm, and premium, matching the luxury theme of the academy.
`;

    // 2.5 Second timeout controller to fall back smoothly if network hangs
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2500);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
          body: JSON.stringify({
            contents: geminiMessages,
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            generationConfig: {
              maxOutputTokens: 350,
              temperature: 0.2,
              thinkingConfig: { thinkingBudget: 0 },
            }
          }),
        }
      );

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        console.warn('Gemini API Warning/Error (falling back to local):', errorText);
        return NextResponse.json({ message: getLocalResponse(userTextLower) });
      }

      const data = await response.json();
      const replyText = data.candidates?.[0]?.content?.parts?.[0]?.text || getLocalResponse(userTextLower);

      return NextResponse.json({ message: replyText });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      console.warn('Gemini API fetch failed or timed out (falling back to local):', fetchError);
      return NextResponse.json({ message: getLocalResponse(userTextLower) });
    }
  } catch (error) {
    console.error('Chat API Error (falling back to local):', error);
    return NextResponse.json({ message: getLocalResponse(userText) });
  }
}

function matchesKeyword(query, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(query);
}

function matchLocalFallback(query) {
  if (!query) return null;
  for (const fallback of LOCAL_FALLBACKS) {
    if (fallback.keywords.some(keyword => matchesKeyword(query, keyword))) {
      return fallback.response;
    }
  }
  return null;
}

function getLocalResponse(query) {
  if (!query) {
    return "Hello! I'm Murphi, your Murphism Academy AI Guide. Ask me anything about our courses, fees, degree programs, or career placement support!";
  }
  return matchLocalFallback(query) ||
    "I'm Murphi, the Murphism Academy AI. I can answer any questions you have about Graphic Design, Web Development, 3D Modelling, Animation, VFX, AI, and our B.Sc. Degree. What would you like to know about these fields or our programs?";
}
