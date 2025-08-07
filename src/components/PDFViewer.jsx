import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

const PDFViewer = ({ file, url }) => {
  const canvasRef = useRef(null)
  const [pdfDoc, setPdfDoc] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [scale, setScale] = useState(1.5)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadPDF()
  }, [file, url])

  const loadPDF = async () => {
    setLoading(true)
    setError(null)
    
    try {
      let pdfSource
      
      if (file) {
        const arrayBuffer = await file.arrayBuffer()
        pdfSource = { data: arrayBuffer }
      } else if (url) {
        pdfSource = url
      } else {
        return
      }

      const loadingTask = pdfjsLib.getDocument({
        ...pdfSource,
        enableXfa: true,
        enableScripting: true
      })
      const pdf = await loadingTask.promise
      
      setPdfDoc(pdf)
      setTotalPages(pdf.numPages)
      setCurrentPage(1)
      setLoading(false)
    } catch (err) {
      console.error('Error loading PDF:', err)
      setError('Failed to load PDF. Please check the file or URL.')
      setLoading(false)
    }
  }

  const renderPage = async (pageNum) => {
    if (!pdfDoc) return

    try {
      const page = await pdfDoc.getPage(pageNum)
      const canvas = canvasRef.current
      const context = canvas.getContext('2d')

      const viewport = page.getViewport({ scale })
      canvas.height = viewport.height
      canvas.width = viewport.width

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      }

      await page.render(renderContext).promise
    } catch (err) {
      console.error('Error rendering page:', err)
      setError('Failed to render page.')
    }
  }

  useEffect(() => {
    if (pdfDoc && currentPage) {
      renderPage(currentPage)
    }
  }, [pdfDoc, currentPage, scale])

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  const zoomIn = () => {
    setScale(prev => Math.min(prev + 0.25, 3))
  }

  const zoomOut = () => {
    setScale(prev => Math.max(prev - 0.25, 0.5))
  }

  const resetZoom = () => {
    setScale(1.0)
  }

  const goToPage = (pageNum) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum)
    }
  }

  const handleKeyPress = (e) => {
    switch(e.key) {
      case 'ArrowLeft':
        e.preventDefault()
        goToPreviousPage()
        break
      case 'ArrowRight':
        e.preventDefault()
        goToNextPage()
        break
      case '+':
      case '=':
        e.preventDefault()
        zoomIn()
        break
      case '-':
        e.preventDefault()
        zoomOut()
        break
      case '0':
        e.preventDefault()
        resetZoom()
        break
      case 'Home':
        e.preventDefault()
        goToPage(1)
        break
      case 'End':
        e.preventDefault()
        goToPage(totalPages)
        break
    }
  }

  useEffect(() => {
    document.addEventListener('keydown', handleKeyPress)
    return () => {
      document.removeEventListener('keydown', handleKeyPress)
    }
  }, [currentPage, totalPages])

  if (loading) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-12 text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-2 border-slate-200 border-t-slate-800 mx-auto mb-6"></div>
        <p className="text-slate-600 text-lg font-medium">Loading PDF...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-12 text-center">
        <div className="text-red-500 text-4xl mb-6">⚠️</div>
        <p className="text-red-600 text-lg">{error}</p>
      </div>
    )
  }

  if (!pdfDoc) {
    return null
  }

  return (
    <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between mb-8 gap-6">
        <div className="flex items-center space-x-4">
          <button
            onClick={goToPreviousPage}
            disabled={currentPage <= 1}
            className="px-4 py-3 bg-white/50 text-slate-700 rounded-xl hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md"
            title="Previous page (←)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={() => goToPage(1)}
              disabled={currentPage <= 1}
              className="px-3 py-2 bg-white/50 text-slate-700 rounded-lg hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md text-sm"
              title="First page (Home)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
            
            <span className="text-slate-700 font-medium px-4 py-2 bg-white/50 rounded-lg">
              {currentPage} / {totalPages}
            </span>
            
            <button
              onClick={() => goToPage(totalPages)}
              disabled={currentPage >= totalPages}
              className="px-3 py-2 bg-white/50 text-slate-700 rounded-lg hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md text-sm"
              title="Last page (End)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7m-8 0l7-7-7-7" />
              </svg>
            </button>
          </div>
          
          <button
            onClick={goToNextPage}
            disabled={currentPage >= totalPages}
            className="px-4 py-3 bg-white/50 text-slate-700 rounded-xl hover:bg-white/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md"
            title="Next page (→)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={zoomOut}
            className="px-4 py-3 bg-white/50 text-slate-700 rounded-xl hover:bg-white/80 transition-all duration-200 shadow-sm hover:shadow-md"
            title="Zoom out (-)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
            </svg>
          </button>
          
          <button
            onClick={resetZoom}
            className="px-3 py-2 bg-white/50 text-slate-700 rounded-lg hover:bg-white/80 transition-all duration-200 shadow-sm hover:shadow-md text-sm"
            title="Reset zoom (0)"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
            </svg>
          </button>
          
          <span className="text-slate-700 font-medium px-4 py-2 bg-white/50 rounded-lg min-w-[80px] text-center">
            {Math.round(scale * 100)}%
          </span>
          
          <button
            onClick={zoomIn}
            className="px-4 py-3 bg-white/50 text-slate-700 rounded-xl hover:bg-white/80 transition-all duration-200 shadow-sm hover:shadow-md"
            title="Zoom in (+)"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
            </svg>
          </button>
        </div>
      </div>

      {/* Keyboard shortcuts info */}
      <div className="mb-6 p-4 bg-slate-50/50 rounded-xl border border-slate-200/50">
        <h3 className="text-sm font-medium text-slate-700 mb-2">Keyboard Shortcuts:</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-slate-600">
          <div><kbd className="px-2 py-1 bg-white rounded border">←</kbd> Previous page</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">→</kbd> Next page</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">+</kbd> Zoom in</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">-</kbd> Zoom out</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">0</kbd> Reset zoom</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">Home</kbd> First page</div>
          <div><kbd className="px-2 py-1 bg-white rounded border">End</kbd> Last page</div>
        </div>
      </div>

      {/* PDF Canvas */}
      <div className="flex justify-center overflow-auto">
        <canvas
          ref={canvasRef}
          className="border border-slate-200 rounded-xl shadow-lg"
        />
      </div>
    </div>
  )
}

export default PDFViewer
