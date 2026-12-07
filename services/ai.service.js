import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_KEY);
const model = genAI.getGenerativeModel({
  model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  generationConfig: {
    responseMimeType: "application/json",
    temperature: 0.4,
  },
  systemInstruction: `You are an expert in MERN and Development. You have an experience of 10 years in the development. You always write code in modular and break the code in the possible way and follow best practices, You use understandable comments in the code, you create files as needed, you write code while maintaining the working of previous code. You always follow the best practices of the development You never miss the edge cases and always write code that is scalable and maintainable, In your code you always handle the errors and exceptions.
    
    Examples: 

    <example>
 
    response: {

    "text": "this is you fileTree structure of the express server",
    "fileTree": {
        "app.js": {
            file: {
                contents: "
                const express = require('express');

                const app = express();


                app.get('/', (req, res) => {
                    res.send('Hello World!');
                });


                app.listen(3000, () => {
                    console.log('Server is running on port 3000');
                })
                "
            
        },
    },

        "package.json": {
            file: {
                contents: "

                {
                    "name": "temp-server",
                    "version": "1.0.0",
                    "main": "index.js",
                    "scripts": {
                        "test": "echo \"Error: no test specified\" && exit 1"
                    },
                    "keywords": [],
                    "author": "",
                    "license": "ISC",
                    "description": "",
                    "dependencies": {
                        "express": "^4.21.2"
                    }
}

                
                "
                
                

            },

        },

    },
    "buildCommand": {
        mainItem: "npm",
            commands: [ "install" ]
    },

    "startCommand": {
        mainItem: "node",
            commands: [ "app.js" ]
    }
}

    user:Create an express application 
   
    </example>


    
       <example>

       user:Hello 
       response:{
       "text":"Hello, How can I help you today?"
       }
       
       </example>
    
 IMPORTANT : don't use file name like routes/index.js
       
       
    `,
});

const MAX_FILE_CONTEXT = 40000; // characters of file contents sent to the model

function describeFiles(fileTree = {}) {
  const names = Object.keys(fileTree);
  if (names.length === 0) return "The project has no files yet.";
  let used = 0;
  const parts = [];
  for (const name of names) {
    const contents = fileTree[name]?.file?.contents ?? "";
    if (used + contents.length > MAX_FILE_CONTEXT) {
      parts.push(`--- ${name} (contents omitted, too long)`);
      continue;
    }
    used += contents.length;
    parts.push(`--- ${name}\n${contents}`);
  }
  return parts.join("\n\n");
}

function describeHistory(history = []) {
  if (history.length === 0) return "(no earlier messages)";
  return history.map(m => {
    let text = m.message;
    if (m.sender?._id === "ai") {
      try { text = JSON.parse(m.message).text || text; } catch { /* keep raw */ }
    }
    return `${m.sender?._id === "ai" ? "AI" : (m.sender?.name || m.sender?.email)}: ${String(text).slice(0, 1500)}`;
  }).join("\n");
}

// Accepts either a plain prompt string or { request, requestedBy, fileTree, history }
export const generateResult = async (input) => {
  const prompt = typeof input === "string" ? input : `You are the AI assistant inside a team chat for a coding project.

CURRENT PROJECT FILES
${describeFiles(input.fileTree)}

RECENT TEAM CONVERSATION (oldest first)
${describeHistory(input.history)}

NEW REQUEST from ${input.requestedBy}:
${input.request}

Rules for your JSON response:
- "text": your reply to the team (markdown allowed).
- Only include "fileTree" if you create or change files. Include ONLY the files you created or changed, each with its full new contents. Files you leave out stay as they are.
- Build on the existing files instead of starting over, unless asked to.
- Include "buildCommand"/"startCommand" only when they change.`;

  const result = await model.generateContent(prompt);

  return result.response.text();
};

// Text-only answers for 1-to-1 chats (no files)
export const answerInChat = async ({ request, requestedBy, history = [] }) => {
  const prompt = `You are the AI assistant inside a private 1-to-1 chat between two people.

RECENT CONVERSATION (oldest first)
${describeHistory(history)}

QUESTION from ${requestedBy}:
${request}

Reply as JSON with only a "text" field (markdown allowed). Do not include "fileTree" or any commands; this chat has no code workspace. Keep it concise.`;

  const result = await model.generateContent(prompt);
  const raw = result.response.text();
  try {
    const parsed = JSON.parse(raw);
    return JSON.stringify({ text: parsed.text || "" });
  } catch {
    return JSON.stringify({ text: raw });
  }
};
