import express from 'express'
import morgan from 'morgan'
import fs from 'fs'
import path from 'path'
import pty from 'node-pty'
import http from 'http'
import { Server } from 'socket.io'
import cors from 'cors'
const app = express()

const server = http.createServer(app)

const io = new Server(server,{
    cors: {
        origin: "*",
        methods: ["GET", "POST","PATCH","DELETE"]
    }
})



app.use(cors({
    origin : "https://react-forge.me",
    methods : ["GET", "POST","PATCH","DELETE","OPTIONS"]
}))

app.use(morgan('dev'))
app.use(express.json())

app.get('/health', (req, res) => {
    res.status(200).json({
        message: "ok"
    })
})

app.get("/", async (req, res) => {
    res.status(200).json({
        message: "Agent landing page"
    })
})

app.get('/ready', (req, res) => {
    res.status(200).json({
        message: "ok"
    })
})

const WORK_DIR = '/workspace'

const shell = process.platform === 'win32' ? 'powershell.exe' : 'bash';
const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-color',
    cols: 80,
    rows: 30,
    cwd: WORK_DIR,
    env: process.env
});

ptyProcess.onData((data) => {
    console.log(data)
   io.emit("terminal-output",data)
});

io.on('connection',(socket)=>{
    console.log(`user connected:  ${socket.id}, below is all the data about connection`)
      console.log({
        id: socket.id,
        address: socket.handshake.address,
        host: socket.handshake.headers.host
    });
    socket.on("terminal-input",(data)=>{
        ptyProcess.write(data)
    })



    socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
  });
})
/*
@route: GET /list-files
@description: List files
@access: Private
*/
app.get("/list-files", (req, res) => {

    const files = []

    const listFiles = (dirPath) => {
        console.log(dirPath)
        const children = fs.readdirSync(dirPath, {
            withFileTypes: true
        })

        children.forEach(child => {

            const fullPath = path.join(dirPath, child.name);

            if (child.isDirectory()) {

                const dirName = child.name
                if (dirName !== 'node_modules' && dirName !== '.git') {
                    listFiles(fullPath)
                }

            } else {

                files.push(fullPath.replace(WORK_DIR, ''))

            }
        })

    }

    listFiles(WORK_DIR);

    res.status(200).json({
        message: "files fetched successfully",
        files
    })

})

/*
@route: GET /read-files?files=file1,file2,file3
@description: Read files
@access: Private
*/
app.get("/read-files", async (req, res) => {


    const files = req.query.files
    const fileList = files.split(",");

    if (!files) {
        return res.status(400).json({
            message: "files query param required"
        })
    }

    const fileContents = fileList.map((file) => {

        if (!fs.existsSync(path.join(WORK_DIR, file))) {
            return {
                file: path.join(WORK_DIR, file),
                error: "file not found"
            }
        }

        const content = fs.readFileSync(path.join(WORK_DIR, file), "utf-8")

        return {
            file: path.join(WORK_DIR, file),
            content: content
        }


    })
    res.status(200).json({
        message: "files read successfully",
        files: fileContents
    })

})

/*
@route: POST /write-file
@description: Write files
@access: Private
*/
app.post("/write-files", (req, res) => {
    const files = req.body.files
    if (!files || !Array.isArray(files)) {
        return res.status(400).json({
            message: "files required in array format"
        })
    }
    const updatedFiles = files.map(({ file, content }) => {
        const filePath = path.join(WORK_DIR, file)
        const fileDir = path.dirname(filePath)
        try {
            fs.mkdirSync(fileDir,
                {
                    recursive: true
                }
            )
            fs.writeFileSync(filePath, content)
            return {
                [filePath]: "file created successfully"
            }
        } catch (err) {
            return {
                [filePath]: "error in creating file"
            }
        }
    })
    res.status(200).json({
        message: "files updated successfully",
        files: updatedFiles
    })
})

/*
@route: PATCH /update-file
@description: update file content
@access: Private
*/
app.patch("/update-files", (req, res) => {
    const files = req.body.files

    if (!files || !Array.isArray(files)) {
        return res.status(400).json({
            message: "files required in array format"
        })
    }
    const updatedFiles = files.map(({ file, content }) => {
        const filePath = path.join(WORK_DIR, file)
        if (!fs.existsSync(filePath)) {
            return {
                [filePath]: "file not found"
            }
        }
        try {
            fs.writeFileSync(filePath, content)
            return {
                [filePath]: "file updated successfully"
            }
        } catch (err) {
            return {
                [filePath]: "error in updating file"
            }
        }
    })
    res.status(200).json({
        message: "files updated successfully",
        files: updatedFiles
    })

})

app.delete("/delete-files",(req,res)=>{
    const files = req.body.files
    if(!files || !Array.isArray(files)){
        return res.status(400).json({
            message: "files required in array format"
        })
    }
    const deletedFiles = files.map(({file})=>{
        const filePath = path.join(WORK_DIR,file)
        if(!fs.existsSync(filePath)){
            return {
                [filePath]:"file not found"
            }
        }
        try {
            fs.unlinkSync(filePath)
            return {
                [filePath]:"file deleted successfully"
            }
        } catch (err) {
            return {
                [filePath]:"error in deleting file"
            }
        }
    })
    res.status(200).json({
        message: "files deleted successfully",
        files: deletedFiles
    })
})
export default server