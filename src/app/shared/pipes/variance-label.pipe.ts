import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'varianceLabel',
  standalone: true
})
export class VarianceLabelPipe implements PipeTransform {
  transform(variance: number): string {
    const absFormatted = Math.abs(variance).toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD'
    });
    if (variance > 0) return `${absFormatted} under`;
    if (variance < 0) return `${absFormatted} over`;
    return 'On budget';
  }
}
