import { Link } from 'react-router-dom'

const column1 = () => {
  return (
    <div className="sm:col-span-2 lg:col-span-4 flex flex-row justify-start items-center gap-[6%] sm:gap-[26%] md:gap-[31%] lg:gap-28 h-16 lg:h-0 lg:pb-8">
      <Link to="/" className="flex items-center shrink-0">
        <div className="overflow-hidden items-center mb-3">
          <img
           src={"https://ik.imagekit.io/muzzammilk6/Dar-ul-Ameen/logo-horizontal-transparent_EFypsl_lm.png"}
           alt={"Dar-ul-Ameen"}
           draggable={false}
           className="h-16 w-36 sm:h-20 mt-2 sm:w-48 object-cover object-center select-none"
          />
      </div>             
      </Link>
      <p className="text-base text-white/70 leading-normal">
        {"Thoughtful learning for children. "}
        <br className="lg:hidden"/>
        {"Reassuring support for families."}
      </p> 
    </div>
  )
}

export default column1