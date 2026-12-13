/** The points the Extensions section renders and other extensions fill. */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'

/**
 * More of an open row in the Extensions section, below its tools and contract (`mcp` lists its servers there). Input
 * is the extension's name; the provider returns null for the others.
 */
export const ExtensionDetails = definePoint<string, ReactNode>('extensions.extension-details')
