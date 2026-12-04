"use strict";

function table(headers, rows) {
  return `<div class="table-scroll" tabindex="0"><table class="data-table"><thead><tr>${headers.map(x=>`<th scope="col">${x}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr><th scope="row">${row[0]}</th>${row.slice(1).map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
const list = (...items) => `<ul>${items.map(x=>`<li>${x}</li>`).join("")}</ul>`;
const steps = (...items) => `<ol>${items.map(x=>`<li>${x}</li>`).join("")}</ol>`;
const flow = (...nodes) => `<ol class="flow" aria-label="Processing sequence">${nodes.map(x=>`<li>${x}</li>`).join("")}</ol>`;
const check = (q,a) => `<details class="quick"><summary>${q}</summary><p>${a}</p></details>`;
const trap = text => `<aside class="note"><strong>Exam trap.</strong> ${text}</aside>`;
const projectionTable = table(["Quantity","Dimensions","Meaning"],[
  ["X","n × d<sub>model</sub>","One input embedding per token"],
  ["W<sub>Q</sub>, W<sub>K</sub>","d<sub>model</sub> × d<sub>k</sub>","Two distinct learned projections to the common query/key width"],
  ["W<sub>V</sub>","d<sub>model</sub> × d<sub>v</sub>","Learned projection to the value width"],
  ["Q, K","n × d<sub>k</sub>","One query and one key per input token"],
  ["V","n × d<sub>v</sub>","One value per input token"],
  ["K<sup>T</sup>","d<sub>k</sub> × n","One column per key"],
  ["QK<sup>T</sup>, A","n × n","Raw scores and normalized weights for every query–key pair"],
  ["Z = AV","n × d<sub>v</sub>","Contextual output with the value width"]
]);

const modules = [
 {id:1, short:"Introduction", title:"Introduction to Transformers", summary:"Self-attention, parallel training and the model families built on Transformers.", topics:[
  ["foundations","Self-attention and parallelism","5–7, 12",`
   <p>A <strong>Transformer</strong> is a deep learning architecture for NLP and other sequence data. Self-attention lets each token compare itself with the other tokens in the same sequence and build a representation informed by context. A full attention map for n tokens has n² query–key pairs.</p>
   <p>The slides emphasize six benefits. Transformers capture long-range dependencies, process input positions in parallel during training, use self-attention to model context, scale better than RNNs and LSTMs, work well on very large datasets, and form the basis of modern LLMs. Direct connections and parallel training explain the practical gains.</p>
   ${table(["Feature","RNN / LSTM","Transformer"],[
     ["Processing","Sequential, one at a time","Parallel over available input tokens"],
     ["Long-range dependencies","Difficult","Direct comparisons via self-attention"],
     ["Training speed","Slower","Faster through parallelism"],
     ["Architecture","Recurrent","Attention-based"],
     ["Performance emphasis","Useful for small tasks","Strong on large tasks"],
     ["Typical use in the slides","Older NLP systems","Modern models including GPT and BERT"]
   ])}
   ${trap("Parallel processing of available positions and sequential next-token generation can coexist in the same Transformer.")}`],
  ["pipeline","From text to contextual vectors","8–9",`
   <p>Use the sentence <em>The cat is on the mat</em> to trace the flow. Tokenization converts text into tokens. Each token becomes an embedding vector. Positional encoding adds order information. The sequence passes through repeated Transformer blocks. The blocks build one contextual representation per token. A generative model such as GPT uses representations to predict the next token.</p>
   ${flow("Input text","Tokenization","Embeddings + positional encoding","Transformer block × N","Contextual vectors")}
   <p>The block shown in the deck repeats <strong>multi-head attention → Add &amp; Norm → feed-forward network → Add &amp; Norm</strong>. Only the block repeats. The diagram ends at representations. Next-token prediction is the subsequent language-model step.</p>`],
  ["families","Model families and applications","10–12",`
   ${table(["Model","Architecture in the deck","Main use"],[
     ["BERT","Encoder-only","Understanding, classification and named entity recognition (NER)"],
     ["GPT","Decoder-only","Text generation"],
     ["T5","Encoder–decoder","Text-to-text, summarization and translation"],
     ["LLaMA","Decoder-only","Meta LLM, described as open-source in the deck"],
     ["PaLM","Decoder-only","Large-scale Google language model"],
     ["Claude","Decoder-only","Anthropic conversational AI"]
   ])}
   <p>Use the deck’s family grouping for review. Its speaker note cautions that closed vendors rarely publish complete architectural details. The practical family mnemonic is <strong>encode to understand, decode to generate, encode and decode to transform input text into output text</strong>.</p>
   <p>Applications listed in the deck include text generation, summarization, translation, chatbots, question answering, code generation, content creation and research assistance.</p>`]
 ]},
 {id:2, short:"NLP evolution", title:"NLP Evolution", summary:"From rule-based pipelines and word embeddings to recurrence, gates and attention.", topics:[
  ["eras","Five eras of NLP models","3",`
   ${table(["Period (course timeline)","Era","Change"],[
     ["Pre-2013","Traditional NLP","Rule-based systems, bag of words, TF-IDF and n-grams. Limited understanding."],
     ["2013–2015","Word embeddings","Word2Vec and GloVe represent words as dense vectors."],
     ["2015–2017","Recurrent networks","RNN, LSTM and GRU process sequential inputs."],
     ["2017–2018","Attention","Focus on important words and improve handling of long-term dependencies."],
     ["2018 onward","Transformers and LLMs","Self-attention without recurrence. Scalable, high-performing models such as BERT, GPT, T5 and LLaMA."]
   ])}
   <p>The historical sequence identifies the need addressed at each stage. Embeddings represent word meaning, recurrence tracks order, attention gives focus, and Transformers remove recurrence. The timeline categories describe eras of adoption.</p>`],
  ["recurrence","RNN state and LSTM gates","4–5",`
   <p>A <strong>recurrent neural network (RNN)</strong> reads the sequence one input at a time. It carries a hidden state forward as a summary of previous inputs. h₂ depends on h₁, and h₃ depends on h₂. Processing step 3 must wait for step 2. Long chains make early information harder to learn and retain. The speaker note connects this to vanishing gradients.</p>
   ${flow("x₁ → RNN → h₁","x₂ + h₁ → RNN → h₂","x₃ + h₂ → RNN → h₃")}
   <p>The <strong>long short-term memory (LSTM)</strong> is an improved RNN. It uses learned gates to control information flow. Gate values between 0 and 1 scale how much information passes.</p>
   ${table(["Gate","Question to remember"],[["Forget","What prior information should be dropped?"],["Input","What new information should be stored?"],["Output","What information should be exposed in the hidden output?"]])}
   <p>At time t, xₜ is processed by the gated cell, which produces hₜ. LSTMs preserve longer dependencies better than plain RNNs. Their time steps remain sequential and very long sequences remain difficult.</p>
   ${flow("Input xₜ","Gated cell · forget, input, output","Hidden output hₜ")}`],
  ["comparison","Limitations and trade-offs","6–8",`
   <p>RNNs and LSTMs process sequentially, struggle with long-range dependencies and very long sequences, train more slowly because time steps are dependent, and have limited performance and scalability on large datasets. Transformers use self-attention, parallelize token processing, connect distant positions directly and train efficiently at scale. Parallelism is hardware-friendly on GPUs.</p>
   ${table(["Feature","RNN","LSTM","Transformer"],[
     ["Processing","Sequential","Sequential","Parallel across available tokens"],
     ["Long-range dependency","Poor","Better","Strong"],
     ["Architecture","Recurrent","Recurrent with gates","Self-attention without recurrence"],
     ["Training speed","Slow","Slow","Faster"],
     ["Scalability","Limited","Limited","High"],
     ["Performance","Good on small data","Better than plain RNN","Best on large data in the slide comparison"],
     ["Examples","Basic RNN","LSTM, GRU (grouped as gated recurrence)","BERT, GPT, T5, LLaMA"]
   ])}
   ${trap("LSTM gating improves memory. The dependency between time steps persists. The comparison groups GRU with gated recurrent examples.")}`]
 ]},
 {id:3, short:"Architecture", title:"Transformer Architecture", summary:"Trace the encoder and decoder stacks, then identify what each component does.", topics:[
  ["roles","Encoder and decoder roles","10–11, 14",`
   ${flow("Input text","Encoder · understanding","Encoded context","Decoder · generation","Output text")}
   <p>The encoder converts input tokens into contextual embeddings using self-attention. It provides encoded representations for downstream tasks. In the full encoder–decoder system, this context also informs the decoder. BERT uses the encoder family, GPT uses the decoder family, and T5 uses both.</p>
   <p>The decoder generates <strong>auto-regressively</strong>. The known output prefix is used to predict the next token, and the generated token is fed back as part of the next prefix. Masked self-attention blocks future positions. During training this prevents an answer from leaking from later positions. During generation future tokens are unavailable.</p>
   ${check("How do the two stacks differ?","The encoder builds contextual representations. The decoder generates one token at a time and, in an encoder–decoder model, uses cross-attention to read the encoded input.")}
   ${check("Why does the decoder use a causal mask?","It prevents future-token leakage during training and matches the information available at generation time.")}`],
  ["stacks","Inside the two stacks","12",`
   <div class="stacks">
     <div><h3>Encoder × N</h3>${flow("Input tokens","Multi-head self-attention","Add &amp; Norm","Feed-forward network","Add &amp; Norm","Encoded context")}</div>
     <div><h3>Decoder × N</h3>${flow("Output prefix","Masked multi-head self-attention","Add &amp; Norm","Multi-head cross-attention · reads encoded context","Add &amp; Norm","Feed-forward network","Add &amp; Norm","Output tokens")}</div>
   </div>
   <p>Read each stack in processing order. The encoder has one attention sublayer per layer. The decoder layer in this architecture adds a causal self-attention sublayer and uses cross-attention for its encoder-facing sublayer. Each sublayer is followed by Add &amp; Norm in the slide diagram. N is the number of repeated layers. The speaker note gives six in the original Transformer.</p>
   ${trap("Self-attention reads the same sequence. Cross-attention reads the encoder context from the decoder. A decoder-only model has no encoder output to read.")}`],
  ["components","Components, advantages and uses","13–14",`
   ${table(["Component","Role"],[
    ["Multi-head attention","Focus on several positions or relationships at once"],
    ["Positional encoding","Provide token order information"],
    ["Feed-forward network (FFN)","Process features"],
    ["Add &amp; Norm","Residual addition plus LayerNorm"]
   ])}
   <p>Architecture advantages in the deck are better parallelization, handling long-range dependencies, more efficient training and state-of-the-art performance in the course comparison. Examples include BERT, GPT, T5, LLaMA, GPT-2 and GPT-3. Uses include chatbots, search, summarization, translation and coding help.</p>
   ${check("Which component tells the model the token order?","Positional encoding adds order information to token representations.")}`]
 ]},
 {id:4, short:"Attention", title:"Attention & Self-Attention", summary:"Read attention weights, distinguish self and cross attention, and trace the computation.", topics:[
  ["intuition","Relevance and contextual weights","3–4, 8",`
   <p><strong>Attention</strong> scores relevance and gives greater weight to information that matters for the current token. It can connect far-apart words directly. The speaker note illustrates this with a trophy that cannot fit in a suitcase because it is too big. In this interpretation, <em>it</em> refers to the trophy.</p>
   <figure class="weight-figure">
    <div class="weight-grid" aria-label="Illustrative attention weights from cat">${["The","cat","is","sitting","on","the","mat"].map((x,i)=>`<div class="${i===3?"max-weight":""}"><span>${x}</span><strong>${[.05,.10,.05,.60,.10,.05,.05][i].toFixed(2)}</strong></div>`).join("")}</div>
    <figcaption>One query row for “cat” in “The cat is sitting on the mat.” The illustrative weights sum to 1. “Sitting” has 0.60, the largest weight. “On” and “cat” each have 0.10. A different query can assign different weights to the same sentence. The slide’s speaker note offers “cat” and “mat” as possible examples for a query on “sitting.”</figcaption>
   </figure>
   <p>Self-attention builds contextual representations in parallel, handles long-range dependencies, and is a core reason Transformers scale effectively compared with recurrence.</p>`],
  ["types","Self, causal and cross-attention","5",`
   ${table(["Type","Where the information comes from","Effect"],[
    ["Self-attention","Q, K and V come from the same sequence","Contextualizes each token. The encoder and decoder use self-attention."],
    ["Masked self-attention","Q, K and V come from the decoder sequence with a causal restriction","Prevents access to future output tokens and preserves generation order."],
    ["Cross-attention","Q comes from the decoder. K and V come from encoded inputs.","Lets decoder output positions use source information, for example in machine translation."]
   ])}
   <p>For an unmasked sequence, every position can use every position, including itself. A causal mask blocks future positions. The slides describe that as looking at earlier tokens: in next-token prediction the current available prefix may include the current input position.</p>
   ${trap("A causal mask limits visibility within the same sequence. Q from one sequence with K and V from another is cross-attention.")}`],
  ["process","From scores to a weighted sum","6–8",`
   <p>The five steps on slide 6 are embeddings, Q/K/V projections, query–key dot products, softmax and multiplication by V. The scaled formula on slide 7 divides the scores by √d<sub>k</sub> immediately before softmax.</p>
   ${flow("Input embeddings","Linear Q, K, V projections","QKᵀ relevance scores","Divide by √dₖ","Row-wise softmax","Weighted sum of V")}
   ${formulaSheet}
   <p>The speaker note attributes the scaled dot-product formulation to Vaswani et al. (2017), <em>Attention Is All You Need</em>.</p>
   <p>Q describes what is sought, K describes what is available for matching, and V supplies the information included in the output. d<sub>k</sub> is the key-vector dimension. Softmax produces a probability distribution for each query. The output is the weighted mixture of the value rows.</p>`]
 ]},
 {id:5, short:"Q, K & V", title:"Query, Key, Value & Scaled Attention", summary:"Learn the projection dimensions, why scaling matters, and the full calculation.", topics:[
  ["qkv","The three vectors","10, 15–16",`
   <p>Each token embedding is multiplied by three learned weight matrices. A <strong>query</strong> describes what a token seeks. A <strong>key</strong> describes how a token can be matched. A <strong>value</strong> carries the information to extract. The learned key and value projections allow the matching signal and the contributed content to differ.</p>
   <p>In the search engine analogy, the search phrase is the query, page titles are keys, and the page content read after retrieval is the value.</p>
   ${check("Which vectors are compared, and which is mixed?","Compare queries with keys. Mix the values using the attention weights.")}`],
  ["shapes","Learned projections and shapes","11, 16",`
   <p>n is the number of tokens, d<sub>model</sub> is the input embedding width, d<sub>k</sub> is the shared query/key width, and d<sub>v</sub> is the value width. In self-attention the same X feeds every projection. W<sub>Q</sub>, W<sub>K</sub> and W<sub>V</sub> are learned during training.</p>
   ${flow("Shared embeddings X","Three learned maps · W<sub>Q</sub>, W<sub>K</sub>, W<sub>V</sub>","Projected Q, K, V")}
   ${projectionTable}
   ${check("If X is 5 × 768 and dₖ = 64, what are the shapes of Q, K and QKᵀ?","Q and K are both 5 × 64. The score matrix is 5 × 5 because (5 × 64)(64 × 5) = 5 × 5.")}`],
  ["scaling","Scaling, softmax and mixing","12, 15–16",`
   ${steps("Project the embeddings to Q, K and V.","Compare every query to every key to produce QKᵀ.","Divide scores by √dₖ.","Normalize each score row with softmax.","Multiply the attention weights by V.")}
   ${formulaSheet}
   <p>Larger query and key dimensions can produce large dot products. Very large score differences can saturate softmax, making it nearly one-hot and leaving tiny gradients. Scaling by √d<sub>k</sub> keeps scores in a more useful range before normalization.</p>
   ${flow("Tokens → Q, K, V","Dot products + scaling","Softmax weights","Weighted sum with V","Output Z")}
   ${check("Why divide the scores by √dₖ before softmax?","Scaling limits the score magnitude so softmax is less likely to saturate and leave tiny gradients.")}
   ${trap("The divisor uses key width. Softmax divides by a sum of exponentials within each query row. The final multiplication uses V.")}`
  ],
  ["worked","The complete attention calculation","13–14",`
   <p>The instructor example follows three tokens with d<sub>k</sub> = 2, from Q, K and V to the final weighted output. The walkthrough displays the transposed keys, raw scores, scaled scores, exponential row sums, attention weights and exact-precision output with the deck’s rounding explained.</p>
   <a class="button primary" href="#math/attention-example-0">Open the complete worked solution</a>`]
 ]}
];

const reviewPlan = [
 {title:"Module 1 · Foundations",mins:10,target:"#m1",links:[["Self-attention and parallel training","#m1/foundations"],["Model families and applications","#m1/families"]],focus:"Recite the six advantages and map BERT, GPT and T5 to their architectures. Trace the text-to-vector pipeline."},
 {title:"Module 2 · NLP Evolution",mins:15,target:"#m2",links:[["Five historical eras","#m2/eras"],["RNN state and LSTM gates","#m2/recurrence"]],focus:"Put the five eras in order. Recall what each LSTM gate controls and why recurrent time steps remain sequential."},
 {title:"Module 3 · Architecture",mins:15,target:"#m3",links:[["Encoder and decoder stacks","#m3/stacks"],["Components and uses","#m3/components"]],focus:"Draw both stacks. Identify where the causal mask, encoded context, FFN, positional encoding, and Add & Norm belong."},
 {title:"Module 4 · Attention",mins:15,target:"#m4",links:[["Where Q, K and V come from","#m4/types"],["Scores and weights","#m4/process"]],focus:"Explain self-attention, masked self-attention and cross-attention. Read one query row and identify how weights are normalized."},
 {title:"Module 5 & Mathematics",mins:25,target:"#math",links:[["Projection shapes","#m5/shapes"],["Complete instructor example","#math/attention-example-0"]],focus:"Write the complete formula from memory. Check inner dimensions, transpose K, divide by √dₖ, normalize each row and multiply by V."},
 {title:"Mock exam",mins:30,target:"#builder",links:[],focus:"Complete 30 mixed questions. Flag uncertain answers and return to them before submission."},
 {title:"Mistake review",mins:10,target:"#bank",links:[["Latest score and weak topics","#progress"]],focus:"Redo misses before reading explanations. Write down the distinction or calculation step that caused each mistake."}
];

const courseContext = `<details class="lesson quick" id="course-context"><summary>Course overview and roadmap</summary>
  <p class="source">Module 1 deck · Slides 1–3 · Other decks · Slide 1</p>
  <p>The instructor’s full course runs from RNNs and self-attention to training, fine-tuning, inference and a RAG project, with theory, code and worked examples. This midterm hub covers the first five modules.</p>
  <h3>Course-wide outcomes</h3>
  ${list("Explain why Transformers replaced RNNs and LSTMs.","Compute scaled dot-product attention by hand.","Describe encoders, decoders, multi-head attention and positional encoding.","Trace tokenization, embeddings and next-token prediction.","Compare pre-training, fine-tuning, instruction tuning, RLHF and LoRA.","Use Hugging Face, run efficient inference and build a RAG application.")}
  <h3>Fifteen-module roadmap</h3>
  ${table(["Part","Topics as listed"],[["A · Foundations","1 Introduction · 2 NLP evolution · 3 Encoder and decoder · 4 Attention · 5 Query, key, value · 6 Multi-head and positions · 7 Layers and FFN"],["B · Language models","8 Tokenization · 9 LLM fundamentals · 10 Training stages · 11 Model families · 12 Loss and training"],["C · Practice","13 Hugging Face · 14 Inference and quantization · 15 RAG mini project"]])}
  </details>`;
