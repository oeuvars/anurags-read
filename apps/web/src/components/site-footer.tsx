import { For } from 'solid-js'
import { VERDICT_BANDS } from '@anurags-read/core/constants'
import { SOURCES } from '../posts/constants'
import { Col, Grid } from './ui/grid'
import { Table, TableBody, TableCell, TableHead, TableRow } from './ui/table'
import { Typography } from './ui/typography'

export const SiteFooter = () => (
  <Grid
    as="footer"
    colsMd={2}
    colsLg={4}
    class="mt-17.5 gap-x-6 gap-y-8 border-t border-line pt-3.5 pb-10 text-[13px]"
  >
    <Col as="section" spanLg={2}>
      <Typography as="h2" tone="muted" class="pb-2">
        Sources
      </Typography>
      <ul class="columns-2 gap-6 sm:columns-3">
        <For each={SOURCES}>
          {(source) => (
            <li class="break-inside-avoid py-0.5">
              <a href={source.url} target="_blank" rel="noopener" class="hover:text-signal">
                {source.company}
              </a>
            </li>
          )}
        </For>
      </ul>
    </Col>
    <Col as="section" spanLg={2}>
      <Typography as="h2" tone="muted" class="pb-2">
        How posts are scored
      </Typography>
      <Table class="border-b-0">
        <TableBody>
          <For each={VERDICT_BANDS}>
            {(band) => (
              <TableRow>
                <TableHead scope="row" class="w-px whitespace-nowrap">
                  {band.range}
                </TableHead>
                <TableCell classList={{ 'text-signal': band.verdict === 'Must read' }}>{band.verdict}</TableCell>
              </TableRow>
            )}
          </For>
        </TableBody>
      </Table>
    </Col>
  </Grid>
)
