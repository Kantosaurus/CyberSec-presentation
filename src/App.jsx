import React, { useState, useRef, useEffect } from 'react'
import PDFViewer from './components/PDFViewer'
import PDFViewerWithJS from './components/PDFViewerWithJS'
import FileUpload from './components/FileUpload'

function App() {
  const [pdfFile, setPdfFile] = useState(null)
  const [pdfUrl, setPdfUrl] = useState('')
  const [showWelcome, setShowWelcome] = useState(true)
  const [javascriptEnabled, setJavascriptEnabled] = useState(true)

  const handleFileUpload = (file) => {
    setPdfFile(file)
    setPdfUrl('')
    setShowWelcome(false)
  }

  const handleUrlInput = (url) => {
    setPdfUrl(url)
    setPdfFile(null)
    setShowWelcome(false)
  }

  const handleClear = () => {
    setPdfFile(null)
    setPdfUrl('')
    setShowWelcome(true)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="container mx-auto px-6 py-12">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-light text-slate-800 mb-2">
            PDF Viewer
          </h1>
          <p className="text-slate-600 text-lg">
            View and navigate your documents with ease
          </p>
        </div>
        
        <div className="max-w-5xl mx-auto">
          {/* JavaScript Security Toggle - Available before upload */}
          <div className="mb-8 p-6 bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-medium text-slate-800 mb-1">JavaScript Security Settings</h3>
                <p className="text-sm text-slate-600">Configure security before uploading any PDF</p>
              </div>
              <div className="flex items-center space-x-4">
                <span className={`text-sm font-medium px-3 py-1 rounded-full ${
                  javascriptEnabled 
                    ? 'bg-orange-100 text-orange-700 border border-orange-200' 
                    : 'bg-green-100 text-green-700 border border-green-200'
                }`}>
                  {javascriptEnabled ? 'VULNERABILITY TESTING' : 'SECURE MODE'}
                </span>
                <button
                  onClick={() => setJavascriptEnabled(!javascriptEnabled)}
                  className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                    javascriptEnabled ? 'bg-orange-500' : 'bg-green-500'
                  }`}
                  title={javascriptEnabled ? 'Switch to Secure Mode' : 'Enable Vulnerability Testing'}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform shadow-sm ${
                      javascriptEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
            <div className="text-sm text-slate-600">
              {javascriptEnabled ? (
                <div className="space-y-2">
                  <div className="flex items-start space-x-2">
                    <span className="text-orange-500 mt-0.5">⚠️</span>
                    <div>
                      <strong className="text-orange-700">Vulnerability Testing Mode:</strong>
                      <ul className="mt-1 space-y-1 text-slate-600">
                        <li>• PDF JavaScript execution is enabled</li>
                        <li>• Malicious PDFs can trigger alerts and execute code</li>
                        <li>• Use for security research and testing only</li>
                        <li>• Multiple bypass techniques are active</li>
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-start space-x-2">
                    <span className="text-green-500 mt-0.5">✅</span>
                    <div>
                      <strong className="text-green-700">Secure Mode:</strong>
                      <ul className="mt-1 space-y-1 text-slate-600">
                        <li>• PDF JavaScript execution is completely disabled</li>
                        <li>• Safe for viewing any PDF files</li>
                        <li>• No vulnerability testing or code execution</li>
                        <li>• Recommended for general use</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <FileUpload 
            onFileUpload={handleFileUpload} 
            onUrlInput={handleUrlInput}
          />
          
          {(pdfFile || pdfUrl) && (
            <div className="mt-12">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-light text-slate-800">
                  {pdfFile ? pdfFile.name : 'PDF Document'}
                </h2>
                <button
                  onClick={handleClear}
                  className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg hover:bg-slate-300 transition-all duration-200"
                  title="Load a different PDF"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
              </div>
                             <PDFViewerWithJS 
                 file={pdfFile} 
                 url={pdfUrl}
                 javascriptEnabled={javascriptEnabled}
               />
            </div>
          )}

          {showWelcome && !pdfFile && !pdfUrl && (
            <div className="mt-12 text-center">
              <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-12">
                <svg className="w-24 h-24 mx-auto text-slate-400 mb-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <h3 className="text-2xl font-light text-slate-800 mb-4">Welcome to PDF Viewer</h3>
                <p className="text-slate-600 mb-6 max-w-md mx-auto">
                  Upload a PDF file or enter a URL to get started. You can also drag and drop files directly onto the upload area.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-slate-500">
                  <div className="flex items-center justify-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    <span>Drag & Drop</span>
                  </div>
                  <div className="flex items-center justify-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>Fast Loading</span>
                  </div>
                  <div className="flex items-center justify-center space-x-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Secure</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
