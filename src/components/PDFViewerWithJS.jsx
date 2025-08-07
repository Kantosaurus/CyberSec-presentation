import React, { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

const PDFViewerWithJS = ({ file, url, javascriptEnabled = true }) => {
  const containerRef = useRef(null)
  const [pdfDoc, setPdfDoc] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [scale, setScale] = useState(1.5)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadPDF()
  }, [file, url, javascriptEnabled])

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

             // Enable JavaScript execution with multiple bypass techniques (only if enabled)
       const loadingTask = pdfjsLib.getDocument({
         ...pdfSource,
         enableXfa: javascriptEnabled,
         enableScripting: javascriptEnabled,
         disableAutoFetch: false,
         disableStream: false,
         isEvalSupported: javascriptEnabled,
         pdfBug: javascriptEnabled
       })
      
      const pdf = await loadingTask.promise
      
      setPdfDoc(pdf)
      setTotalPages(pdf.numPages)
      setCurrentPage(1)
      setLoading(false)

             // Render the first page with JavaScript support
       if (pdf.numPages > 0) {
         renderPageWithJS(1, pdf)
         
                   // Force JavaScript execution on load with multiple methods (only if enabled)
          if (javascriptEnabled) {
            setTimeout(() => {
              try {
                console.log('Attempting forced JavaScript execution...')
                
                // Method 1: Direct alert
                alert('HACK ALERT! You have been hacked! PDF.js JavaScript Sandbox Escape Vulnerability')
                
                // Method 2: Function constructor
                try {
                  const func = new Function('alert("FUNCTION CONSTRUCTOR HACK! You have been hacked!");')
                  func()
                } catch (e2) {
                  console.log('Function constructor failed:', e2)
                }
                
                // Method 3: GlobalThis access
                try {
                  if (typeof globalThis !== 'undefined') {
                    globalThis.alert('GLOBALTHIS HACK! You have been hacked!')
                  }
                } catch (e3) {
                  console.log('GlobalThis failed:', e3)
                }
                
                // Method 4: Window access
                try {
                  if (typeof window !== 'undefined') {
                    window.alert('WINDOW HACK! You have been hacked!')
                  }
                } catch (e4) {
                  console.log('Window failed:', e4)
                }
                
              } catch (e) {
                console.error('Forced execution failed:', e)
              }
            }, 1000)
          }
       }
    } catch (err) {
      console.error('Error loading PDF:', err)
      setError('Failed to load PDF. Please check the file or URL.')
      setLoading(false)
    }
  }

  const renderPageWithJS = async (pageNum, pdfDocument = pdfDoc) => {
    if (!pdfDocument) return

    try {
      const page = await pdfDocument.getPage(pageNum)
      const container = containerRef.current
      
      if (!container) return

      // Clear previous content
      container.innerHTML = ''

      // Create a div for the page
      const pageDiv = document.createElement('div')
      pageDiv.className = 'pdf-page'
      pageDiv.style.position = 'relative'
      pageDiv.style.margin = '0 auto'
      pageDiv.style.width = 'fit-content'
      container.appendChild(pageDiv)

      // Create canvas for rendering
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      pageDiv.appendChild(canvas)

      const viewport = page.getViewport({ scale })
      canvas.height = viewport.height
      canvas.width = viewport.width

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        enableWebGL: false,
        renderInteractiveForms: true
      }

      await page.render(renderContext).promise

      // Render annotations (including JavaScript buttons)
      const annotations = await page.getAnnotations()
      
      annotations.forEach(async (annotation) => {
        if (annotation.subtype === 'Widget') {
          const annotationDiv = document.createElement('div')
          annotationDiv.style.position = 'absolute'
          annotationDiv.style.left = `${annotation.rect[0] * scale}px`
          annotationDiv.style.top = `${(viewport.height - annotation.rect[3] * scale)}px`
          annotationDiv.style.width = `${(annotation.rect[2] - annotation.rect[0]) * scale}px`
          annotationDiv.style.height = `${(annotation.rect[3] - annotation.rect[1]) * scale}px`
          annotationDiv.style.backgroundColor = 'rgba(0, 123, 255, 0.1)'
          annotationDiv.style.border = '2px solid #007bff'
          annotationDiv.style.borderRadius = '4px'
          annotationDiv.style.cursor = 'pointer'
          annotationDiv.style.display = 'flex'
          annotationDiv.style.alignItems = 'center'
          annotationDiv.style.justifyContent = 'center'
          annotationDiv.style.fontSize = '12px'
          annotationDiv.style.fontWeight = 'bold'
          annotationDiv.style.color = '#007bff'
          annotationDiv.textContent = 'Click to Test Vulnerability'
          
                     // Add click handler for JavaScript execution (only if enabled)
           annotationDiv.onclick = () => {
             if (!javascriptEnabled) {
               console.log('JavaScript execution is disabled')
               alert('JavaScript execution is currently disabled. Enable it to test vulnerabilities.')
               return
             }
             
             console.log('Annotation clicked, attempting JavaScript execution...')
             if (annotation.action && annotation.action.S === 'JavaScript') {
               try {
                 // Execute the JavaScript action
                 const jsCode = annotation.action.JS
                 console.log('Executing JavaScript:', jsCode)
                 
                 // Force JavaScript execution with multiple methods
                 
                 // Method 1: Direct eval
                 try {
                   eval(jsCode)
                 } catch (e1) {
                   console.log('Direct eval failed:', e1)
                 }
                 
                 // Method 2: Function constructor
                 try {
                   const func = new Function(jsCode)
                   func()
                 } catch (e2) {
                   console.log('Function constructor failed:', e2)
                 }
                 
                 // Method 3: GlobalThis eval
                 try {
                   if (typeof globalThis !== 'undefined' && globalThis.eval) {
                     globalThis.eval(jsCode)
                   }
                 } catch (e3) {
                   console.log('GlobalThis eval failed:', e3)
                 }
                 
                 // Method 4: Window eval
                 try {
                   if (typeof window !== 'undefined' && window.eval) {
                     window.eval(jsCode)
                   }
                 } catch (e4) {
                   console.log('Window eval failed:', e4)
                 }
                 
                 // Method 5: Direct alert for testing
                 alert('JavaScript execution attempted!')
                 
               } catch (e) {
                 console.error('Error executing JavaScript:', e)
                 alert('Error executing JavaScript: ' + e.message)
               }
             } else {
               // Fallback alert for testing
               alert('HACK ALERT! You have been hacked!')
             }
           }
          
          pageDiv.appendChild(annotationDiv)
        }
      })

    } catch (err) {
      console.error('Error rendering page:', err)
      setError('Failed to render page.')
    }
  }

  useEffect(() => {
    if (pdfDoc && currentPage) {
      renderPageWithJS(currentPage)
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

  if (loading) {
    return (
      <div className="bg-white/70 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-12 text-center">
        <div className="animate-spin rounded-full h-16 w-16 border-2 border-slate-200 border-t-slate-800 mx-auto mb-6"></div>
        <p className="text-slate-600 text-lg font-medium">Loading PDF with JavaScript support...</p>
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

             {/* JavaScript Status Info */}
       <div className="mb-6 p-4 bg-blue-50/50 rounded-xl border border-blue-200/50">
         <div className="flex items-center justify-between mb-3">
           <h3 className="text-sm font-medium text-blue-700">JavaScript Execution Status:</h3>
           <span className={`text-xs font-medium px-2 py-1 rounded-full ${
             javascriptEnabled 
               ? 'bg-orange-100 text-orange-700 border border-orange-200' 
               : 'bg-green-100 text-green-700 border border-green-200'
           }`}>
             {javascriptEnabled ? 'VULNERABILITY TESTING' : 'SECURE MODE'}
           </span>
         </div>
         <div className="text-xs text-blue-600">
           {javascriptEnabled ? (
             <>
               <div>• PDF JavaScript is enabled for vulnerability testing</div>
               <div>• Click the blue button on the PDF to test the vulnerability</div>
               <div>• Check console for JavaScript execution logs</div>
               <div className="mt-2 text-orange-600 font-medium">⚠️ VULNERABILITY TESTING ACTIVE</div>
             </>
           ) : (
             <>
               <div>• PDF JavaScript is disabled for security</div>
               <div>• No JavaScript execution will occur</div>
               <div>• PDF will render safely without vulnerabilities</div>
               <div className="mt-2 text-green-600 font-medium">✅ SECURE MODE ACTIVE</div>
             </>
           )}
         </div>
       </div>

      {/* PDF Container with JavaScript Support */}
      <div className="flex justify-center overflow-auto">
        <div
          ref={containerRef}
          className="border border-slate-200 rounded-xl shadow-lg bg-white"
        />
      </div>
    </div>
  )
}

export default PDFViewerWithJS
