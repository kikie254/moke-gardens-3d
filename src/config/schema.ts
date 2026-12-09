import { z } from 'zod'

export const Vec2Schema = z.tuple([z.number(), z.number()])
export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()])

const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Expected 6-digit hex colour such as #101820')

export const BrandConfigSchema = z.object({
  logoUrl: z.string().min(1),
  shortMark: z.string().min(1).max(4).optional(),
  primaryColor: HexColorSchema,
  accentColor: HexColorSchema,
  font: z.string().min(1),
  posterUrl: z.string().min(1).optional(),
})

export const ContactConfigSchema = z.object({
  whatsapp: z.string().min(6),
  email: z.string().email(),
  phone: z.string().min(6),
})

export const BlockModelAssetsSchema = z.object({
  /** Exterior shell GLB in the block's local coordinate system. */
  exteriorUrl: z.string().min(1).optional(),
  /** Interior-only GLB; existing procedural collision remains authoritative. */
  interiorUrl: z.string().min(1).optional(),
})

export const BlockRepresentationSchema = z.enum(['concept', 'approved'])

export const BlockSizeSchema = z.object({
  width: z.number().positive(),
  depth: z.number().positive(),
  floorHeight: z.number().positive().default(2.85),
})

export const BlockConfigSchema = z.object({
  id: z.string().min(1),
  number: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string().default(''),
  floors: z.number().int().min(1).max(60),
  position: Vec3Schema,
  rotation: z.number().default(0),
  size: BlockSizeSchema,
  hasExplorableInterior: z.boolean().default(false),
  facadeColor: HexColorSchema.default('#ebe5d9'),
  accentColor: HexColorSchema.default('#c99e75'),
  trimColor: HexColorSchema.default('#38454e'),
  warmLitSeed: z.number().int().default(1),
  /** Legacy whole-block GLB URL; retained for backwards compatibility. */
  modelUrl: z.string().min(1).optional(),
  /** Independently loaded visual model layers. */
  modelAssets: BlockModelAssetsSchema.optional(),
  /** Conceptual visuals must not be presented as approved architectural drawings. */
  representation: BlockRepresentationSchema.default('concept'),
  architecturalApproval: z.boolean().default(false),
})

export const UnitStatusSchema = z.enum(['available', 'reserved', 'sold'])

export const UnitViewpointSchema = z.object({
  position: Vec3Schema,
  target: Vec3Schema,
  preset: z.string().min(1).optional(),
})

export const UnitConfigSchema = z.object({
  id: z.string().min(1),
  blockId: z.string().min(1),
  floor: z.number().int().min(0),
  label: z.string().min(1),
  type: z.string().min(1),
  areaSqm: z.number().positive(),
  bedrooms: z.number().int().min(0),
  bathrooms: z.number().min(1),
  price: z.number().nonnegative(),
  status: UnitStatusSchema,
  floorPlanUrl: z.string().min(1),
  viewpoint: UnitViewpointSchema,
})

export const TourStopSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  caption: z.string().min(1),
  duration: z.number().positive(),
  position: Vec3Schema,
  target: Vec3Schema,
  hour: z.number().min(0).max(23.5).optional(),
  blockId: z.string().min(1).optional(),
})

export const SiteBoundsSchema = z.object({
  minX: z.number(),
  maxX: z.number(),
  minZ: z.number(),
  maxZ: z.number(),
  walkMinX: z.number(),
  walkMaxX: z.number(),
  walkMinZ: z.number(),
  walkMaxZ: z.number(),
})

export const ParkingBayConfigSchema = z.object({
  id: z.string().min(1),
  position: Vec3Schema,
  rotationY: z.number(),
  occupied: z.boolean(),
  carColor: z.string().optional(),
  carVariant: z.enum(['sedan', 'suv', 'compact']).optional(),
})

export const RouteConfigSchema = z.object({
  id: z.string().min(1),
  waypoints: z.array(Vec3Schema).min(2),
  closed: z.boolean(),
})

export const TreeConfigSchema = z.object({
  position: Vec3Schema,
  scale: z.number().positive(),
  kind: z.enum(['broadleaf', 'palm', 'cypress']),
  rotationY: z.number(),
})

export const StreetLightConfigSchema = z.object({
  position: Vec3Schema,
  rotationY: z.number(),
  kind: z.enum(['road', 'bollard']),
})

export const GardenBedConfigSchema = z.object({
  id: z.string().min(1),
  position: Vec3Schema,
  size: Vec2Schema,
  shrubCount: z.number().int().min(1),
  flowerColor: z.string(),
})

export const BenchConfigSchema = z.object({
  id: z.string().min(1),
  position: Vec3Schema,
  rotationY: z.number(),
})

export const WasteBinConfigSchema = z.object({
  id: z.string().min(1),
  position: Vec3Schema,
  rotationY: z.number(),
})

export const SiteLayoutConfigSchema = z.object({
  bounds: SiteBoundsSchema.optional(),
  hasGatehouse: z.boolean().default(true),
  hasCentralCourtyard: z.boolean().default(true),
  parkingBays: z.array(ParkingBayConfigSchema).optional(),
  gardenBeds: z.array(GardenBedConfigSchema).optional(),
  benches: z.array(BenchConfigSchema).optional(),
  wasteBins: z.array(WasteBinConfigSchema).optional(),
  trees: z.array(TreeConfigSchema).optional(),
  streetlights: z.array(StreetLightConfigSchema).optional(),
  vehicleRoutes: z.array(RouteConfigSchema).optional(),
  pedestrianRoutes: z.array(RouteConfigSchema).optional(),
  aerialViewpoint: z
    .object({
      position: Vec3Schema,
      target: Vec3Schema,
    })
    .optional(),
})

export const ProjectConfigSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    tagline: z.string().min(1),
    subtitle: z.string().optional(),
    footerText: z.string().optional(),
    brand: BrandConfigSchema,
    contact: ContactConfigSchema,
    currency: z.string().min(1),
    locale: z.string().default('en-KE'),
    defaultHour: z.number().min(0).max(23.5).default(14.5),
    blocks: z.array(BlockConfigSchema).min(1),
    units: z.array(UnitConfigSchema),
    tour: z.array(TourStopSchema),
    site: SiteLayoutConfigSchema.optional(),
  })
  .superRefine((cfg, ctx) => {
    const checkUniqueIds = (
      items: Array<{ id: string }>,
      path: 'blocks' | 'units' | 'tour',
    ) => {
      const seen = new Set<string>()
      items.forEach((item, idx) => {
        if (seen.has(item.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [path, idx, 'id'],
            message: `Duplicate ${path.slice(0, -1)} id "${item.id}"`,
          })
        }
        seen.add(item.id)
      })
    }

    checkUniqueIds(cfg.blocks, 'blocks')
    checkUniqueIds(cfg.units, 'units')
    checkUniqueIds(cfg.tour, 'tour')

    const blocksById = new Map(cfg.blocks.map((block) => [block.id, block]))
    cfg.units.forEach((unit, idx) => {
      const block = blocksById.get(unit.blockId)
      if (!block) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['units', idx, 'blockId'],
          message: `Unit "${unit.id}" references unknown blockId "${unit.blockId}"`,
        })
        return
      }
      if (unit.floor > block.floors) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['units', idx, 'floor'],
          message: `Unit "${unit.id}" floor ${unit.floor} is outside block "${block.id}" which has ${block.floors} floors`,
        })
      }
    })

    cfg.tour.forEach((stop, idx) => {
      if (stop.blockId && !blocksById.has(stop.blockId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tour', idx, 'blockId'],
          message: `Tour stop "${stop.id}" references unknown blockId "${stop.blockId}"`,
        })
      }
    })
  })

export type Vec2 = z.infer<typeof Vec2Schema>
export type Vec3 = z.infer<typeof Vec3Schema>
export type BrandConfig = z.infer<typeof BrandConfigSchema>
export type ContactConfig = z.infer<typeof ContactConfigSchema>
export type BlockModelAssets = z.infer<typeof BlockModelAssetsSchema>
export type BlockRepresentation = z.infer<typeof BlockRepresentationSchema>
export type BlockConfig = z.infer<typeof BlockConfigSchema>
export type UnitStatus = z.infer<typeof UnitStatusSchema>
export type UnitConfig = z.infer<typeof UnitConfigSchema>
export type TourStop = z.infer<typeof TourStopSchema>
export type SiteLayoutConfig = z.infer<typeof SiteLayoutConfigSchema>
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>
