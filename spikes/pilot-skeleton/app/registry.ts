// Static plugin registry (ADR-0010): the compiled-in plugins, in dependency order.
import type { Plugin } from '../core/plugin';
import { M01 } from '../plugins/M01/manifest';
import { M02 } from '../plugins/M02/manifest';
import { M03 } from '../plugins/M03/manifest';
import { M04 } from '../plugins/M04/manifest';
import { M05 } from '../plugins/M05/manifest';
import { M06 } from '../plugins/M06/manifest';
import { M07 } from '../plugins/M07/manifest';
import { M08 } from '../plugins/M08/manifest';
import { M09 } from '../plugins/M09/manifest';
import { M10 } from '../plugins/M10/manifest';
import { M11 } from '../plugins/M11/manifest';
import { M14 } from '../plugins/M14/manifest';

export const REGISTRY: Plugin[] = [M01, M02, M03, M04, M05, M06, M11, M07, M08, M09, M10, M14] as Plugin[];
