import express from 'express'
import morgan from 'morgan'
import fs from 'fs'
import path from 'path'

const app = express()

app.use(morgan('dev'))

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


/*
@route: GET /list-files
@description: List files
@access: Private
*/
app.get("/list-files",  (req, res) => {

    const files = []

    const listFiles = (dirPath) => {

        const children = fs.readdirSync(dirPath,{
            withFileTypes:true
        })

        children.forEach(child => {

            const fullPath = path.join(dirPath, child.name);

            if (child.isDirectory()) {

                const dirName = child.name
                if (dirName !== 'node_modules' && dirName !== '.git') {
                    listFiles(fullPath)
                }

            }else{

                files.push(fullPath)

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
export default app