import { useCallback, useState } from 'react'
import Cropper from 'react-easy-crop'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Slider } from '@/components/ui/slider'
import { RotateCw, ZoomIn } from 'lucide-react'

interface ImageCropperProps {
  imageSrc: string
  isOpen: boolean
  onClose: () => void
  onCropComplete: (croppedImage: Blob) => void
}

export function ImageCropper({ imageSrc, isOpen, onClose, onCropComplete }: ImageCropperProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<{ x: number; y: number; width: number; height: number } | null>(null)

  const onCropCompleteInternal = useCallback((_croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels)
  }, [])

  function createImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const image = new Image()
      image.addEventListener('load', () => resolve(image))
      image.addEventListener('error', (error) => reject(error))
      image.setAttribute('crossOrigin', 'anonymous')
      image.src = url
    })
  }

  function getRadianAngle(degreeValue: number) {
    return (degreeValue * Math.PI) / 180
  }

  async function getCroppedBlob(): Promise<Blob | null> {
    if (!croppedAreaPixels) return null

    const image = await createImage(imageSrc)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    const rotRad = getRadianAngle(rotation)

    // Calculate bounding box of the rotated image
    const sin = Math.abs(Math.sin(rotRad))
    const cos = Math.abs(Math.cos(rotRad))
    const bBoxWidth = image.width * cos + image.height * sin
    const bBoxHeight = image.width * sin + image.height * cos

    // Set canvas to the bounding box size
    canvas.width = bBoxWidth
    canvas.height = bBoxHeight

    // Translate to center, rotate, draw image
    ctx.translate(bBoxWidth / 2, bBoxHeight / 2)
    ctx.rotate(rotRad)
    ctx.translate(-image.width / 2, -image.height / 2)
    ctx.drawImage(image, 0, 0)

    const data = ctx.getImageData(0, 0, bBoxWidth, bBoxHeight)

    // Set canvas to final crop size
    canvas.width = croppedAreaPixels.width
    canvas.height = croppedAreaPixels.height

    // Paste rotated image data and then crop
    ctx.putImageData(
      data,
      Math.round(-croppedAreaPixels.x),
      Math.round(-croppedAreaPixels.y)
    )

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.95)
    })
  }

  const handleCropImage = async () => {
    try {
      const blob = await getCroppedBlob()
      if (!blob) return
      onCropComplete(blob)
      onClose()
    } catch (error) {
      console.error('Error cropping image:', error)
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Crop Your Photo</DialogTitle>
          <DialogDescription>
            Adjust and crop your image to select the perfect portion
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Cropper */}
          <div className="relative w-full bg-muted rounded-lg overflow-hidden" style={{ height: '400px' }}>
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={1}
              cropShape="rect"
              showGrid
              onCropChange={setCrop}
              onCropComplete={onCropCompleteInternal}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
            />
          </div>

          {/* Zoom Control */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ZoomIn className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Zoom</span>
            </div>
            <Slider
              value={[zoom]}
              onValueChange={(value) => setZoom(value[0])}
              min={1}
              max={3}
              step={0.1}
              className="w-full"
            />
          </div>

          {/* Rotation Control */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium">Rotation</span>
            </div>
            <Slider
              value={[rotation]}
              onValueChange={(value) => setRotation(value[0])}
              min={0}
              max={360}
              step={1}
              className="w-full"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleCropImage} className="bg-primary hover:bg-primary/90">
              Apply Crop
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
