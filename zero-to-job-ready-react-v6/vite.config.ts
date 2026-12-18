import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  plugins:[react(),tailwindcss()],
  server:{host:'0.0.0.0',allowedHosts:true},
  build:{
    rolldownOptions:{
      output:{
        codeSplitting:{groups:[
          {name:'ui-sdk-react',test:(id:string)=>id.includes('/node_modules/@ui-sdk/react/')},
          {name:'ui-sdk-core',test:(id:string)=>id.includes('/node_modules/@ui-sdk/core/')},
          {name:'react-vendor',test:(id:string)=>id.includes('/node_modules/react/')||id.includes('/node_modules/react-dom/')||id.includes('/node_modules/scheduler/')}
        ]}
      }
    }
  }
})
