// Stable IDs keep review history independent of the order of these exercises.
function diagnosticCards() {
  const cards = [];
  function add(id, book, ch, title, prompt, code, line, fix, cause, distractor, feedback, trace, check, result) {
    const lines = code.split("\n");
    const corrected = lines.slice();
    corrected[line - 1] = fix;
    cards.push({
      id: "debug~" + id, k:"work", t:"Debug", b:book, c:ch, s:"", title,
      f:prompt, h:check, bug:{
        lines, bad:line-1, q:"What explains the failure?",
        opts:[[cause,true,trace],[distractor,false,feedback]]
      },
      a:"**"+title+"**\n\n"+cause+"\n\n"+trace+"\n\n**Corrected code**\n\n```python\n"+corrected.join("\n")+"\n```",
      transfer:result
    });
  }
  const py = "book-python", np = "book-numerical", ml = "chapters";
  add("rows",py,1,"Three names for one row",
    "Only the first row should change. Why does the last row print 7 too?",
    "grid = [[0, 0]] * 3\ngrid[0][1] = 7\nprint(grid[2][1])",1,"grid = [[0, 0] for _ in range(3)]",
    "List repetition repeats references to a single inner list.",
    "Index 1 always addresses the last column of every row.",
    "The first index already selected one row. Check how many distinct rows were created.",
    "The outer list has three slots, but all point at the same pair of zeros. Changing the pair through any slot changes what you see through the other two. A comprehension evaluates the inner list expression on each pass.",
    "Count the inner lists allocated before the assignment.",
    ["Would copying the outer list with grid[:] fix this?","No. The new outer list would still point at the same inner list."]);
  add("closures",py,2,"A loop variable outlives its loop",
    "These functions should return 0, 1 and 2. All three return 2.",
    "jobs = []\nfor i in range(3):\n    jobs.append(lambda: i)\nprint([f() for f in jobs])",3,"    jobs.append(lambda i=i: i)",
    "Each function looks up the same name when called.",
    "The list holds three copies of the last function.",
    "Each lambda creates a distinct function. Look at when the value of i is read.",
    "No function runs during the loop. By the time the calls happen, i is 2. A default parameter captures the current integer when each function is created. This is useful when registering callbacks for different layers.",
    "Separate creating a function from calling it.",
    ["What if i referred to a mutable configuration?","The default stores a reference. Future mutations would still be visible unless you copied the configuration."]);
  add("iterator",py,2,"A consumed validation stream",
    "The second pass should sum to 6. It returns 0.",
    "xs = iter([1, 2, 3])\ncount = sum(1 for x in xs)\ntotal = sum(xs)",1,"xs = [1, 2, 3]",
    "Both passes share one iterator. The first exhausts it.",
    "The counting expression replaces the elements with ones.",
    "The expression produces ones for the counter. It never writes to xs.",
    "The first sum asks for values until the iterator signals exhaustion. The second sees no values, so it returns its starting value, zero. A list supplies a fresh iterator for each pass.",
    "Ask where the cursor is after count finishes.",
    ["What if the stream cannot fit in memory?","Compute the count and running sum in the same loop, or reopen the source for a second pass."]);
  add("view",np,1,"The slice shares storage",
    "Mask the first two scores for a preview while preserving the original NumPy array.",
    "x = np.array([3, 5, 8])\npreview = x[:2]\npreview[:] = 0\nprint(x)",2,"preview = x[:2].copy()",
    "A basic NumPy slice usually shares the original buffer.",
    "NumPy broadcasts zero into every array of this dtype.",
    "Broadcasting only fills the target shape. Check which buffer the target uses.",
    "The slice has its own shape but refers to the first two cells of x. The in-place assignment leaves x equal to [0, 0, 8]. Copy just the two cells before masking them.",
    "Which statement was supposed to make the preview independent?",
    ["Does x[[0, 1]] share that same buffer?","No. Advanced indexing with a list of indices returns a copy here."]);
  add("broadcast",np,2,"A plausible loss with the wrong shape",
    "Each prediction should be paired with one target. The mean squared error should be 0 but is 2.",
    "p = np.array([[1.], [3.]])\ny = np.array([1., 3.])\nerr = p - y\nloss = (err ** 2).mean()",3,"err = p[:, 0] - y",
    "The column and the vector broadcast to a 2 by 2 matrix.",
    "The mean needs a different denominator.",
    "A different divisor cannot turn positive squared errors into zero.",
    "Align dimensions from the right. Shapes (2, 1) and (2,) expand to (2, 2). The differences are [[0, -2], [2, 0]]. Two accidental cross-example comparisons supply the entire loss. Selecting column zero makes both operands length two.",
    "Write down the shape of err before squaring.",
    ["Why might a unit test with one example miss this?","With one example there are no cross-example pairs. Assert matching shapes before subtraction and test multiple distinct targets."]);
  add("softmax",np,3,"Shift before exponentiating",
    "Two equal logits should split probability evenly. Both outputs are NaN in float64.",
    "z = np.array([1000., 1000.])\ne = np.exp(z)\np = e / e.sum()",2,"e = np.exp(z - z.max())",
    "The exponential overflows before normalization.",
    "Equal logits make the denominator zero.",
    "Exponentials of finite real numbers are positive. Consider the largest representable value.",
    "Both exponentials become infinity. Dividing infinity by infinity is undefined. Subtracting the maximum changes both logits to zero, giving 1 / (1 + 1). The common exponential factor cancels in the ratio.",
    "Check the intermediate values before the division.",
    ["What changes for a batch with classes in the last dimension?","Subtract z.max(axis=-1, keepdims=True) and normalize along that same axis so every sample has its own shift."]);
  add("axis",ml,4,"One class decision per example",
    "Rows are samples and columns are classes. The classifier returns three labels for two samples.",
    "scores = np.array([[1, 4, 0],\n                   [3, 1, 2]])\nlabels = scores.argmax(axis=0)",3,"labels = scores.argmax(axis=1)",
    "The reduction removes the sample axis instead of the class axis.",
    "argmax returns the largest value rather than its position.",
    "argmax returns an index. Which dimension is it indexing?",
    "Axis zero asks which sample had the highest score for each class, yielding [1, 0, 1]. Axis one asks which class wins within each sample, yielding [1, 0].",
    "Which dimension should disappear?",
    ["What makes a square test batch deceptive?","Both reductions produce the same length. Check values as well as shapes and use a non-square fixture."]);
  add("leak",ml,2,"A test set with a vote",
    "The last 20 rows are held out. Which line lets them influence the training features?",
    "train = X[:-20]\ntest = X[-20:]\nmu = X.mean(axis=0)\ntrain = train - mu\ntest = test - mu",3,"mu = train.mean(axis=0)",
    "The centering statistic was fitted to the entire dataset.",
    "Subtracting the same mean from both splits causes leakage.",
    "Using one training-fitted transform on both splits keeps their coordinates comparable.",
    "Imagine every held-out value jumps by 100. With the original code, even the centered training rows move. A training-only mean leaves them unchanged. Apply the frozen transform to new observations at inference time.",
    "Which computed value depends on rows from both splits?",
    ["Where should centering happen in cross-validation?","Fit a new mean inside each training fold and apply it to that fold’s validation rows."]);
  add("grad",np,4,"A broken gradient path",
    "The loss has a gradient function, yet w.grad is None. Both inputs should receive gradients.",
    "w = torch.tensor(2., requires_grad=True)\nx = torch.tensor(3., requires_grad=True)\ny = w.detach() * x\ny.backward()",3,"y = w * x",
    "Detaching w removes its path to the loss.",
    "A scalar output always needs an explicit gradient argument.",
    "A scalar real output gets a seed gradient of one by default.",
    "The detached value is still 2, so the forward result is 6. Autograd sees only the path through x and computes x.grad = 2. Restoring the other path also gives w.grad = 3.",
    "A correct forward value can hide a missing edge.",
    ["Would calling requires_grad_ on the detached tensor reconnect w?","No. It starts a new leaf. Gradients would accumulate on that leaf rather than the original w."]);
  add("eval",np,5,"Validation with dropout still on",
    "A network with dropout gives different validation scores on identical inputs. The validation pass should be deterministic.",
    "model.train()\nwith torch.no_grad():\n    a = model(x)\n    b = model(x)",1,"model.eval()",
    "Training mode keeps dropout sampling masks even with gradients off.",
    "no_grad resamples model parameters on each call.",
    "no_grad affects graph recording. It does not touch parameter values.",
    "Two passes can drop different activations. eval changes dropout behavior and makes standard batch normalization use its running statistics. no_grad saves the memory of recording a backward graph. These controls are independent.",
    "Which flag controls the behavior of layers?",
    ["What should happen before the next training batch?","Call model.train() again. Leaving evaluation mode on silently changes how some layers learn."]);
  add("loss",ml,5,"The last batch has too much influence",
    "The first batch has four examples with mean loss 1. The last has one with loss 6. The epoch mean should be 2.",
    "means = [1., 6.]\nsizes = [4, 1]\nepoch = np.mean(means)",3,"epoch = np.average(means, weights=sizes)",
    "A mean of means gives both batches equal weight.",
    "The final batch must be discarded.",
    "Discarding it would omit the hardest example and change the quantity being measured.",
    "The unweighted result is 3.5. Recover the sum of individual losses as 4 × 1 + 1 × 6 = 10, then divide by the five examples. This assumes each batch reported an ordinary mean over examples.",
    "How much influence does the last example get?",
    ["For a mean over non-padding tokens, what should the weights be?","Use the number of valid tokens behind each mean. Example counts can be misleading for variable-length sequences."]);
  add("shuffle",np,6,"Features lost their labels",
    "After shuffling, labels no longer match their samples. Preserve the original pairings.",
    "order = rng.permutation(len(X))\nx_batch = X[order]\ny_batch = y[rng.permutation(len(y))]",3,"y_batch = y[order]",
    "Two draws generally produce different permutations.",
    "Integer indexing sorts the indices before selecting rows.",
    "NumPy respects the supplied index order. Compare the two index arrays.",
    "Suppose features use [2, 0, 1] while labels use [1, 2, 0]. The first pair now mixes sample 2 with label 1. Shapes stay valid and the training loop can run for hours on scrambled supervision.",
    "Follow one original sample through both indexing operations.",
    ["Would seeding the generator once solve this?","No. It makes the sequence repeatable, including the mismatch. Use the same index array for every aligned field."]);
  return cards;
}
