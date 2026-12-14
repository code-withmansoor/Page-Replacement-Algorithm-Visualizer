# Verified Test Cases

Run `node tests/test_algorithms.js` (needs Node.js) to re-verify. The suite also cross-checks 3,000 random inputs against an independent implementation, and checks validation rules.

| # | Reference string | Frames | FIFO faults | LRU faults | Optimal faults | Note |
|---|---|---|---|---|---|---|
| 1 | 7 0 1 2 0 3 0 4 2 3 0 3 2 | 3 | 10 | 9 | 7 | Sample input (hits: 3 / 4 / 6) |
| 2 | 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1 | 3 | 15 | 12 | 9 | Textbook example |
| 3 | 1 2 3 4 1 2 5 1 2 3 4 5 | 3 | 9 | 10 | 7 | FIFO beats LRU here |
| 4 | 1 2 3 4 1 2 5 1 2 3 4 5 | 4 | 10 | 8 | 6 | Belady's anomaly: FIFO faults rise from 9 to 10 with more frames |
| 5 | 1 1 1 1 1 | 3 | 1 | 1 | 1 | Repeated references |
| 6 | 1 2 3 4 5 | 1 | 5 | 5 | 5 | One frame |
| 7 | 1 1 2 2 1 1 | 1 | 3 | 3 | 3 | One frame with repeats |
| 8 | 1 2 3 4 5 | 10 | 5 | 5 | 5 | More frames than pages |

Sample (case 1) ratios: FIFO hit 23.08% / fault 76.92%; LRU hit 30.77% / fault 69.23%; Optimal hit 46.15% / fault 53.85%.
