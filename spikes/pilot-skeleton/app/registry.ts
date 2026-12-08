// Static plugin registry (ADR-0010): the compiled-in plugins, in dependency order.
import type { Plugin } from '../core/plugin';
import { M01 } from '../plugins/M01/manifest';
import { M02 } from '../plugins/M02/manifest';

export const REGISTRY: Plugin[] = [M01 as Plugin, M02 as Plugin];
