api: POST "http://localhost/api/sandbox/start,
description: creates an container of react app image for sandboxing
returns --> {
    "message": "Sandbox created successfully",
    "sandboxId": "dfde05c5-9697-4c05-bc23-622f820338f3",
    "response": [
        null,
        null
    ],
    "agentUrl": "dfde05c5-9697-4c05-bc23-622f820338f3.agent.localhost",
    "previewUrl": "dfde05c5-9697-4c05-bc23-622f820338f3.preview.localhost"
}

api: GET "*.agent.localhost/list-files",
description: list all files recursivley present in that image of react app inside that container
returns --> {
    "message": "files fetched successfully",
    "files": [
        "/.dockerignore",
        "/.gitignore",
        "/README.md",
        "/dockerfile",
        "/eslint.config.js",
        "/index.html",
        "/package-lock.json",
        "/package.json",
        "/public/vite.svg",
        "/src/App.css",
        "/src/App.jsx",
        "/src/assets/react.svg",
        "/src/index.css",
        "/src/main.jsx",
        "/vite.config.js"
    ]
}

api: GET "*.agent.localhost/read-files?files=src/App.jsx,dockerfile",
description: list all files recursivley present in that image of react app inside that container
returns --> {
    "message": "files read successfully",
    "files": [
        {
            "file": "/workspace/src/App.jsx",
            "content": "import { useState } from 'react'\nimport reactLogo from './assets/react.svg'\nimport viteLogo from '/vite.svg'\nimport './App.css'\n\nfunction App() {\n  const [count, setCount] = useState(0)\n\n  return (\n    <>\n      <div>\n        <a href=\"https://vite.dev\" target=\"_blank\">\n          <img src={viteLogo} className=\"logo\" alt=\"Vite logo\" />\n        </a>\n        <a href=\"https://react.dev\" target=\"_blank\">\n          <img src={reactLogo} className=\"logo react\" alt=\"React logo\" />\n        </a>\n      </div>\n      <h1>Vite + React</h1>\n      <div className=\"card\">\n        <button onClick={() => setCount((count) => count + 1)}>\n          count is {count}\n        </button>\n        <p>\n          Edit <code>src/App.jsx</code> and save to test HMR\n        </p>\n      </div>\n      <p className=\"read-the-docs\">\n        Click on the Vite and React logos to learn more\n      </p>\n    </>\n  )\n}\n\nexport default App\n"
        },
        {
            "file": "/workspace/dockerfile",
            "content": "FROM node:20-alpine\r\nWORKDIR /workspace\r\nCOPY package*.json ./\r\nRUN npm install\r\nCOPY . ./\r\nEXPOSE 5173\r\nCMD [\"npm\",\"run\",\"dev\"]\r\n"
        }
    ]
}




api: PATCH "*.agent.localhost/update-files",
description: update files as per mentioned inside files array in body
body:{
    "files":[
        {
            "file":"src/App.jsx",
            "content":"import { useState } from 'react'\nimport reactLogo from './assets/react.svg'\nimport viteLogo from '/vite.svg'\nimport './App.css'\n\nfunction App() {\n  const [count, setCount] = useState(0)\n\n  return (\n    <>\n      <div>\n        <a href=\"https://vite.dev\" target=\"_blank\">\n          <img src={viteLogo} className=\"logo\" alt=\"Vite logo\" />\n        </a>\n        <a href=\"https://react.dev\" target=\"_blank\">\n          <img src={reactLogo} className=\"logo react\" alt=\"React logo\" />\n        </a>\n      </div>\n      <h1>Master + Aryan</h1>\n      <div className=\"card\">\n        <button onClick={() => setCount((count) => count + 1)}>\n          count is {count}\n        </button>\n        <p>\n          Edit <code>src/App.jsx</code> and save to test HMR\n        </p>\n      </div>\n      <p className=\"read-the-docs\">\n        Click on the Vite and React logos to learn more\n      </p>\n    </>\n  )\n}\n\nexport default App\n"
        }
    ]
}
returns --> {
    "message": "files updated successfully",
    "files": [
        {
            "/workspace/src/App.jsx": "file updated successfully"
        }
    ]
}


api: POST "*.agent.localhost/write-files",
description: write files as per mentioned inside files array in body
body:{
    "files":[
        {
            "file":"/src/test/js/script.js",
             "content":"helo js"
        }
    ]
}
returns --> {
    "message": "files updated successfully",
    "files": [
        {
            "/workspace/src/test/js/script.js": "file created successfully"
        }
    ]
}


api: POST "http://localhost/api/ai/invoke",
description: an ai assitant handle tasks like fetching , update and writing files recursivley it behaves as as AI AUTOMATED IDE i.e. user give prompt and ai create the project or modify it.
body:{
    "messages":"create snake game app",
    "projectId":"69d9f849-d686-4421-b4c4-697ddd7f798d"
}
returns --> in form of sse 
Connection closed
13:51:59.364
files updated: /workspace/src/App.jsx
13:45:33.109
(empty)
13:45:33.069
(empty)
13:45:33.044
(empty)
13:45:33.015
(empty)
13:45:32.980
updating file...src/App.jsx
13:45:32.939
readed files: /workspace/src/App.jsx
13:45:18.253
(empty)
13:45:18.220
reading file... src/App.jsx
13:45:18.177
readed files: /workspace/workspace/src/App.jsx
13:45:07.072
(empty)
13:45:07.032
reading file... /workspace/src/App.jsx
13:45:06.981
listed files: /.dockerignore,/.gitignore,/README.md,/dockerfile,/eslint.config.js,/index.html,/package-lock.json,/package.json,/public/vite.svg,/src/App.css,/src/App.jsx,/src/SnakeGame.css,/src/SnakeG
13:44:45.887


api: SOCKET.IO "*.agent.localhost",
description: an socket connection for terminal using nodepty in backend backend fires output on event terminal-output  and client sends commands via event terminal-input.

returns --> 
terminal-output
[?2004hroot@sandbox-pod-dfde05c5-9697-4c05-bc23-622f820338f3:/workspace# [?2004l [?2004hroot@sandbox-pod-dfde05c5-9697-4c05-bc23-622f820338f3:/workspace#
13:58:52.678
terminal-output
README.md eslint.config.js node_modules package.json src dockerfile index.html package-lock.json public vite.config.js
13:58:52.674
terminal-output
ls [?2004l
13:58:52.667
terminal-input
ls
13:58:52.658
Listening to
terminal-output

api: GET "*.preview.localhost/",
description: this provides the preview of the sandbox app running inside container at port 5173