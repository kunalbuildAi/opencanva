import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import CanvaHome from './pages/CanvaHome'
import DesignStudio from './pages/DesignStudio'
import FlowPageV2 from './pages/FlowPageV2'
import ImageGenerator from './pages/ImageGenerator'

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster />
        <Routes>
          <Route path="/" element={<CanvaHome />} />
          <Route path="/studio" element={<ImageGenerator />} />
          <Route path="/flow" element={<FlowPageV2 />} />
          <Route path="/design" element={<DesignStudio />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  )
}

export default App
