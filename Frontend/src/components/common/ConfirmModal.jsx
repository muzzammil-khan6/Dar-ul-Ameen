function ConfirmModal({ message, onYes, onNo }) {
  return (
    <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50">
      <div className="bg-white gap-4 p-2 rounded-xl flex flex-col justify-center h-[200px] w-[350px] text-center">
        <h3 className="text-lg font-semibold">{message}</h3>
        <div className="flex gap-8 justify-center my-4">
          <button onClick={onYes} className="bg-green-500 text-white px-8 py-2 rounded-xl">
            Yes
          </button>
          <button onClick={onNo} className="bg-red-500 text-white px-8 py-2 rounded-xl">
            No
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;