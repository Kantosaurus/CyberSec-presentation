import React, { useState, useRef } from 'react'

const FileUpload = ({ onFileUpload, onUrlInput }) => {
  const [url, setUrl] = useState('')
  const [activeTab, setActiveTab] = useState('file')
  const [isDragOver, setIsDragOver] = useState(false)
  const dropRef = useRef(null)

  const handleFileChange = (event) => {
    const file = event.target.files[0]
    if (file && file.type === 'application/pdf') {
      onFileUpload(file)
    } else {
      alert('Please select a valid PDF file')
    }
  }

  const handleUrlSubmit = (e) => {
    e.preventDefault()
    if (url.trim()) {
      onUrlInput(url.trim())
    }
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragOver(false)
    
    const files = Array.from(e.dataTransfer.files)
    const pdfFile = files.find(file => file.type === 'application/pdf')
    
    if (pdfFile) {
      onFileUpload(pdfFile)
    } else {
      alert('Please drop a valid PDF file')
    }
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8">
      <div className="flex space-x-2 mb-8">
        <button
          onClick={() => setActiveTab('file')}
          className={`px-6 py-3 rounded-xl font-medium transition-all duration-200 ${
            activeTab === 'file'
              ? 'bg-slate-800 text-white shadow-lg'
              : 'bg-white/50 text-slate-600 hover:bg-white/80 hover:text-slate-800'
          }`}
        >
          Upload File
        </button>
        <button
          onClick={() => setActiveTab('url')}
          className={`px-6 py-3 rounded-xl font-medium transition-all duration-200 ${
            activeTab === 'url'
              ? 'bg-slate-800 text-white shadow-lg'
              : 'bg-white/50 text-slate-600 hover:bg-white/80 hover:text-slate-800'
          }`}
        >
          Load from URL
        </button>
      </div>

      {activeTab === 'file' && (
        <div className="space-y-6">
          <div 
            ref={dropRef}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200 ${
              isDragOver 
                ? 'border-slate-500 bg-slate-50/50' 
                : 'border-slate-300 hover:border-slate-400'
            }`}
          >
            <div className="mb-6">
              <svg
                className={`w-16 h-16 mx-auto mb-4 transition-colors ${
                  isDragOver ? 'text-slate-600' : 'text-slate-400'
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <input
              type="file"
              accept=".pdf"
              onChange={handleFileChange}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="cursor-pointer inline-flex items-center px-8 py-4 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              <svg
                className="w-5 h-5 mr-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              Choose PDF File
            </label>
            <p className={`mt-4 text-sm transition-colors ${
              isDragOver ? 'text-slate-600 font-medium' : 'text-slate-500'
            }`}>
              {isDragOver ? 'Drop your PDF file here' : 'or drag and drop a PDF file here'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'url' && (
        <form onSubmit={handleUrlSubmit} className="space-y-6">
          <div>
            <label htmlFor="pdf-url" className="block text-sm font-medium text-slate-700 mb-3">
              PDF URL
            </label>
            <input
              type="url"
              id="pdf-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/document.pdf"
              className="w-full px-4 py-4 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-800 focus:border-transparent bg-white/50 backdrop-blur-sm transition-all duration-200"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full px-6 py-4 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition-all duration-200 shadow-lg hover:shadow-xl font-medium"
          >
            Load PDF
          </button>
        </form>
      )}
    </div>
  )
}

export default FileUpload
