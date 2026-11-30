import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import { DesignProvider } from './design-system'
import { TaskProvider } from './domain/store'
import './app.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><DesignProvider><TaskProvider><App /></TaskProvider></DesignProvider></React.StrictMode>)
