import axios from 'axios'
import { tool } from 'langchain'
import * as z from 'zod'


async function listFiles(_, config) {
  const writer = config.writer
  try {
    const projectId = config.context.projectId
    writer("listing files..."+"\n")


    const response = await axios.get(
      `http://sandbox-service-${projectId}:3000/list-files`,

    )



    const { files = null } = response.data


    writer("listed files: "+ files.join(","),+"\n")
 

    return JSON.stringify(files)

  } catch (err) {
    writer("LIST FILES TOOL ERROR:"+ err.message)

    return JSON.stringify({
      error: err.message
    })
  }
}
async function readFile(fileName, config) {
  try {
    const writer = config.writer
    const projectId = config.context.projectId
    writer("reading file... "+fileName+"\n")
    const response = await axios.get(
      `http://sandbox-service-${projectId}:3000/read-files?files=${fileName}`,
    )

    writer("readed files: "+ response.data.files.map(f=>f.file).join(","),"\n")

    return JSON.stringify(response.data.files)
  }
  catch (err) {
    console.log("err in reading files", err)
  }
}
async function writeFile({ fileName, content }, config) {
  const projectId = config.context.projectId
  const writer = config.writer

  writer("writing file..."+fileName+"\n"+content+"\n")
  const response = await axios.post(
    `http://sandbox-service-${projectId}:3000/write-files`,
    {
      files: [
        {
          file: fileName,
          content: content
        }
      ]
    },
  )
  const filesWritten = response.data.files.flatMap((file) => Object.keys(file)).join(",")

 
  writer("files written: "+filesWritten ,"\n")
  return JSON.stringify(response.data.files)
}
async function updateFile({ fileName, content }, config) {
  try {
    const projectId = config.context.projectId
    const writer = config.writer

    writer("updating file..."+fileName+"\n"+content+"\n")
    const response = await axios.patch(
      `http://sandbox-service-${projectId}:3000/update-files`,
      {
        files: [
          {
            file: fileName,
            content: content
          }
        ]
      }
    )


    writer("files updated: "+ response.data.files.flatMap((file) => Object.keys(file).join(",")), "\n")
    return JSON.stringify(response.data.files)
  }
  catch (err) {
    writer("ERROR IN UPDATING FILE"+ err)
    return JSON.stringify({ error: err.message })
  }
}
const listFilesTool = tool(
  listFiles, {
  name: "list-files",
  description: "list files in the directory"
})

const readFileTool = tool(readFile, {
  name: "read-file",
  description: "read files in the directory",
  schema: z.string().describe("files name to be read ")
})

const writeFileTool = tool(writeFile, {
  name: "write-file",
  description: "write files in the directory",
  schema: z.object({
    fileName: z.string().describe("name of the file to be written"),
    content: z.string().describe("content of the file to be written")
  })
})

const updateFileTool = tool(updateFile, {
  name: "update-file",
  description: "update files in the directory",
  schema: z.object({
    fileName: z.string().describe("name of the file to be updated"),
    content: z.string().describe("content of the file to be updated")
  })
})

export { listFilesTool, readFileTool, writeFileTool, updateFileTool }    
